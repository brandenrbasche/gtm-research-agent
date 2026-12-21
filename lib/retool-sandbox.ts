// Runs the Retool CLI and the coding agent inside a Vercel Sandbox. Shared by
// the workflow steps and scripts/, so the smoke test runs the same code.
// Relative imports only: the scripts run under plain Node, which doesn't
// understand the "@/" alias.
//
// Docs: node_modules/@vercel/sandbox/README.md, https://vercel.com/docs/sandbox/sdk/javascript,
// https://docs.retool.com/build/apps/reference/cli, https://playwright.dev/docs/browsers

import { Sandbox } from "@vercel/sandbox";

// Decision: the Node 22 image, because the Retool CLI requires Node 22 (it also
// ships pnpm). Rejected: the default image, which has Claude Code built in but
// runs Node 24, which Retool doesn't support.
const IMAGE = "vercel/sandbox/node:22";

// pnpm's global bin is already on PATH in this image, so the CLI runs as `retool`.
const RETOOL = "retool";
const APP_DIR = "/vercel/app";

// 30 minutes: up to 20 for the agent, plus about 2 to create and publish the
// app. If a run dies without stopping its sandbox, Vercel stops it here.
// Hobby allows up to 45.
const TIMEOUT_MS = 30 * 60 * 1000;

// The coding agent: Claude Code on the same mid-tier model as the rest of the
// app, through AI Gateway (see `credentials` below).
const AGENT_MODEL = "anthropic/claude-sonnet-5.5";
const AGENT_TIMEOUT_MS = 20 * 60 * 1000; // Sandbox kills the agent after this
const AGENT_MAX_TURNS = "50"; // caps how much one build can spend

// The screenshot of the built app. Playwright is pinned because each version
// only works with the exact Chromium it installed.
const PLAYWRIGHT = "playwright@1.66.1";
const VITE = "./frontend/node_modules/.bin/vite"; // comes with every Retool app
const PREVIEW_DIR = "/tmp/app-preview"; // outside APP_DIR, so it's never pushed to Retool
const PREVIEW_PORT = "4173";
const PREVIEW_URL = `http://localhost:${PREVIEW_PORT}`;
const SCREENSHOT_PATH = "/tmp/app-screenshot.png";

// Creates a sandbox with the Retool CLI and Claude Code ready to use.
//
// Decision: start from the template snapshot (SANDBOX_SNAPSHOT_ID, made by
// scripts/build-sandbox-snapshot.mts). If it's missing or broken, install the
// tools instead: a few seconds slower, but a build never fails over the template.
//
// Decision: persistent: false, so the sandbox is thrown away when stopped.
// Rejected: the default, which saves the disk; nothing in it is worth keeping.
//
// Decision: Sandbox's managed AI Gateway credentials. The sandbox only holds a
// placeholder; the real, short-lived credential is added to requests as they
// leave for AI Gateway, and Sandbox points Claude Code at AI Gateway.
// Rejected: passing our key in. Part of the agent's prompt comes from the web,
// so a page could try to steer an agent that has a shell; there should be no
// real key for it to find.
// Doc: https://vercel.com/docs/sandbox/concepts/credentials
export async function createRetoolSandbox(snapshotId = process.env.SANDBOX_SNAPSHOT_ID) {
  const common = { persistent: false, timeout: TIMEOUT_MS, credentials: { aiGateway: true } } as const;

  if (snapshotId) {
    try {
      return await Sandbox.create({ ...common, source: { type: "snapshot", snapshotId } });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`Couldn't start from the template snapshot (${reason}); installing the tools instead`);
    }
  }

  const sandbox = await Sandbox.create({ ...common, image: IMAGE });
  try {
    await installTools(sandbox);
  } catch (error) {
    await sandbox.stop();
    throw error;
  }
  return sandbox;
}

// The tools every build needs: the Retool CLI, Claude Code, and Retool's
// `retool-ready` skill (its guide to building these apps).
export async function installTools(sandbox: Sandbox) {
  await runInSandbox(sandbox, "install the Retool CLI", "pnpm", ["add", "-g", "@tryretool/cli"]);
  await runInSandbox(sandbox, "install Claude Code", "npm", ["install", "-g", "@anthropic-ai/claude-code"]);
  await runInSandbox(sandbox, "install Retool's skill", RETOOL, [
    "skill", "install", "retool-ready", "--agent", "claude-code",
  ]);
}

// The headless browser that takes the screenshot, baked into the snapshot.
//
// Decision: separate from installTools. Without a snapshot, a build skips the
// browser and ends with no screenshot. Rejected: installing it there too, which
// slows that build down and lets a browser problem stop the app being built.
//
// --with-deps adds the Linux libraries Chromium needs (it runs sudo apt-get).
// --only-shell skips the full desktop browser; headless is all we use.
export async function installBrowser(sandbox: Sandbox) {
  await runInSandbox(sandbox, "install Playwright", "pnpm", ["add", "-g", PLAYWRIGHT]);
  await runInSandbox(sandbox, "install Chromium", "playwright", [
    "install", "--with-deps", "--only-shell", "chromium",
  ]);
}

// Logs the CLI in to Retool at the start of every build, never in the snapshot,
// so the token is never saved into the template.
//
// The token goes in as an env var on this one command and bash fills it in, so
// the stored command arguments only ever say "$RETOOL_TOKEN". (`--token` needs
// a value: despite Retool's docs, it doesn't read RETOOL_TOKEN.)
export async function loginToRetool(sandbox: Sandbox) {
  const { RETOOL_HOST, RETOOL_TOKEN } = process.env;
  if (!RETOOL_HOST || !RETOOL_TOKEN) {
    throw new Error("RETOOL_HOST and RETOOL_TOKEN must be set.");
  }
  await runInSandbox(
    sandbox,
    "log in to Retool",
    "bash",
    ["-lc", `${RETOOL} auth login --host "$RETOOL_HOST" --token "$RETOOL_TOKEN"`],
    { env: { RETOOL_HOST, RETOOL_TOKEN } },
  );
}

// Creates the app from Retool's starter template, installs its packages and
// checks it builds. The name includes text the rep typed, so it's passed as
// its own argument, never through a shell.
export async function createRetoolApp(sandbox: Sandbox, name: string) {
  await runInSandbox(sandbox, "create the app", RETOOL, [
    "apps", "init", "--dir", APP_DIR, "--name", name, "--json",
  ]);
  await runInSandbox(sandbox, "install the app's packages", "pnpm", ["install"], { cwd: APP_DIR });
  await runInSandbox(sandbox, "check the app", RETOOL, ["check", "--json"], { cwd: APP_DIR });
}

// Opens an app that's already in Retool, by its ID, and installs its packages.
// Used by scripts/backfill-screenshots.mts.
//
// Decision: open the app's own branch (the newest, if there are several).
// Rejected: `retool clone` without --branch, which adds a new branch in Retool.
export async function openRetoolApp(sandbox: Sandbox, appId: string) {
  const output = await runInSandbox(sandbox, "find the app's branch", RETOOL, ["branch", "--app", appId, "--json"]);
  const branches = readJson<{ branchName: string; updatedAt: string }[]>(output, "find the app's branch");
  const [newest] = branches.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (!newest) throw new Error("the app has no branch in Retool");

  await runInSandbox(sandbox, "open the app", RETOOL, [
    "clone", appId, "--branch", newest.branchName, "--dir", APP_DIR,
  ]);
  await runInSandbox(sandbox, "install the app's packages", "pnpm", ["install"], { cwd: APP_DIR });
}

// Starts the coding agent in the background and returns its command ID. The
// workflow checks on it with checkCodingAgent instead of waiting here.
//
// The prompt is passed as one argument, never through a shell.
// --dangerously-skip-permissions: Claude Code normally asks before running
// commands, to protect your computer. This is a throwaway sandbox with no
// secrets, which is exactly what it's for.
export async function startCodingAgent(sandbox: Sandbox, prompt: string) {
  const command = await sandbox.runCommand({
    cmd: "claude",
    args: [
      "-p", prompt,
      "--model", AGENT_MODEL,
      "--max-turns", AGENT_MAX_TURNS,
      "--output-format", "json", // one JSON summary at the end, with the cost
      "--dangerously-skip-permissions",
    ],
    cwd: APP_DIR,
    detached: true,
    timeoutMs: AGENT_TIMEOUT_MS,
  });
  return command.cmdId;
}

export type CodingAgentResult = { costUsd: number; turns: number; model: string };

// How long one check waits before answering "still working". Short, so a
// check is a quick look.
const CHECK_WAIT_MS = 5 * 1000;

// Our own deadline: the agent's limit plus 2 minutes, in case the agent dies
// without reporting back.
const AGENT_DEADLINE_MS = AGENT_TIMEOUT_MS + 2 * 60 * 1000;

// Looks at the agent for up to CHECK_WAIT_MS. Returns null while it's working,
// its cost and turns when it's done, or throws if it failed.
//
// Decision: `wait()` with a short abort signal. A command looked up by its ID
// shows `exitCode: null` until you call `wait()`, even long after it exited.
// Rejected: reading `exitCode` from getCommand, which never changes; an early
// smoke test polled it for hours after the sandbox was gone.
// Doc: https://vercel.com/docs/sandbox/sdk/javascript (Command class accessors)
export async function checkCodingAgent(sandbox: Sandbox, cmdId: string, startedAt: number): Promise<CodingAgentResult | null> {
  const command = await sandbox.getCommand(cmdId);
  const signal = AbortSignal.timeout(CHECK_WAIT_MS);
  let finished;
  try {
    finished = await command.wait({ signal });
  } catch (error) {
    if (!signal.aborted) throw error;
    if (Date.now() - startedAt > AGENT_DEADLINE_MS) throw new Error("the coding agent ran out of time");
    return null; // still working
  }

  const stdout = hideToken(await finished.stdout());
  let summary: { is_error?: boolean; subtype?: string; total_cost_usd?: number; num_turns?: number } = {};
  try {
    summary = JSON.parse(stdout);
  } catch {
    // no JSON summary, e.g. the agent was killed; the exit code explains it
  }

  if (finished.exitCode !== 0 || summary.is_error) {
    console.error(`Coding agent failed (exit ${finished.exitCode}):\n${hideToken(await finished.output("both")).slice(-4000)}`);
    // 137 means killed: it hit AGENT_TIMEOUT_MS.
    if (finished.exitCode === 137) throw new Error("the coding agent ran out of time");
    throw new Error(`the coding agent failed (${summary.subtype ?? `exit ${finished.exitCode}`})`);
  }
  return { costUsd: summary.total_cost_usd ?? 0, turns: summary.num_turns ?? 0, model: AGENT_MODEL };
}

// Pushes the app to Retool, publishes it and returns the live URL.
// `retool push` runs `retool check` first and refuses an app that fails, so
// the agent's work is checked, not taken on trust.
export async function publishRetoolApp(sandbox: Sandbox, identifier: string) {
  await runInSandbox(sandbox, "push the app", RETOOL, ["push", "--wait", "--json", "-m", "First version"], {
    cwd: APP_DIR,
  });
  const publish = await runInSandbox(
    sandbox,
    "publish the app",
    RETOOL,
    ["publish", "--identifier", identifier, "--wait", "--json"],
    { cwd: APP_DIR },
  );
  return readJson<{ publishedAppUrl: string }>(publish, "publish the app").publishedAppUrl;
}

// Takes a picture of the built app's first screen and returns it as a PNG.
//
// Decision: build and serve the app's code here, in the sandbox. A Retool app is
// a normal Vite project and draws without Retool around it. Rejected: opening
// the published app, which needs a browser logged in to Retool.
//
// Only works for apps that keep their data in the frontend, as our prompt asks:
// backend functions run on Retool, so here their data would be missing.
export async function screenshotApp(sandbox: Sandbox): Promise<Buffer> {
  await runInSandbox(sandbox, "build the preview", VITE, ["build", "frontend", "--outDir", PREVIEW_DIR, "--emptyOutDir"], {
    cwd: APP_DIR,
  });

  // Runs in the background until the sandbox stops, or we stop it below.
  const server = await sandbox.runCommand({
    cmd: VITE,
    args: ["preview", "frontend", "--outDir", PREVIEW_DIR, "--port", PREVIEW_PORT, "--strictPort"],
    cwd: APP_DIR,
    detached: true,
  });

  try {
    await runInSandbox(sandbox, "wait for the preview", "curl", [
      "--silent", "--fail", "--output", "/dev/null",
      "--retry", "10", "--retry-delay", "1", "--retry-connrefused",
      PREVIEW_URL,
    ]);
    await runInSandbox(sandbox, "take the screenshot", "playwright", [
      "screenshot",
      "--viewport-size", "1440,900",
      "--color-scheme", "light",
      "--wait-for-selector", "#root > *", // fails if the app draws nothing, so we never save a blank page
      "--wait-for-timeout", "2000", // lets fonts load and chart animations finish
      "--timeout", "30000",
      PREVIEW_URL,
      SCREENSHOT_PATH,
    ]);
  } finally {
    await server.kill().catch(() => {}); // the sandbox is thrown away anyway
  }

  const image = await sandbox.readFileToBuffer({ path: SCREENSHOT_PATH });
  if (!image) throw new Error("the screenshot file is missing");
  return image;
}

// Runs one command and returns its stdout. On failure, logs the full output and
// throws a short message the run page shows as the reason for the fallback.
// The Retool token is blanked out of anything logged, in case the CLI echoes it.
async function runInSandbox(
  sandbox: Sandbox,
  label: string,
  cmd: string,
  args: string[],
  options: { cwd?: string; env?: Record<string, string> } = {},
) {
  const startedAt = Date.now();
  const result = await sandbox.runCommand({ cmd, args, ...options });
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);

  if (result.exitCode !== 0) {
    console.error(`"${label}" failed (exit ${result.exitCode}, ${seconds}s):\n${hideToken(await result.output("both"))}`);
    throw new Error(`"${label}" failed (exit ${result.exitCode})`);
  }
  console.log(`"${label}" finished in ${seconds}s`);
  return hideToken(await result.stdout());
}

function hideToken(text: string) {
  const token = process.env.RETOOL_TOKEN;
  return token ? text.replaceAll(token, "[RETOOL_TOKEN]") : text;
}

// The CLI's --json output goes to stdout; its human-readable notes go to stderr.
function readJson<T>(stdout: string, label: string): T {
  try {
    return JSON.parse(stdout) as T;
  } catch {
    throw new Error(`"${label}" didn't return JSON`);
  }
}
