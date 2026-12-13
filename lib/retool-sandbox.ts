// Running the Retool CLI and the coding agent inside a Vercel Sandbox. Shared by the workflow steps
// (workflows/steps/build-retool-app.ts) and the scripts in scripts/, so the
// smoke test runs exactly the code the workflow runs.
//
// Relative imports only: the scripts run under plain Node, which doesn't
// understand the "@/..." path alias.
//
// Docs: node_modules/@vercel/sandbox/README.md, https://vercel.com/docs/sandbox/sdk/javascript,
// https://docs.retool.com/build/apps/reference/cli

import { Sandbox } from "@vercel/sandbox";

// Decision: Node 22 image, because the Retool CLI requires Node 22; it also
// ships pnpm, which the CLI installs with. We install Claude Code ourselves.
// Rejected: the default "universal" image, which has Claude Code built in
// but runs Node 24, which Retool doesn't list as supported.
const IMAGE = "vercel/sandbox/node:22";

// The image already puts pnpm's global bin folder (/vercel/.global/pnpm/bin)
// on PATH, so a global install of the CLI can be run as plain `retool`.
const RETOOL = "retool";
const APP_DIR = "/vercel/app";

// 30 minutes: the agent gets up to 20 (AGENT_TIMEOUT_MS), plus about 2 for
// creating and publishing the app. If a run dies without stopping its sandbox,
// this is when Vercel stops it. Hobby allows up to 45.
const TIMEOUT_MS = 30 * 60 * 1000;

// The coding agent: Claude Code, on the same mid-tier model as the rest of
// the app. Its model calls go through AI Gateway (see `credentials` below).
const AGENT_MODEL = "anthropic/claude-sonnet-5.5";
const AGENT_TIMEOUT_MS = 20 * 60 * 1000; // Sandbox kills the agent after this
const AGENT_MAX_TURNS = "50"; // caps how much one build can spend

// Creates a sandbox with the Retool CLI ready to use.
//
// Decision: start from the template snapshot (SANDBOX_SNAPSHOT_ID, made by
// scripts/build-sandbox-snapshot.mts), which already has the CLI installed.
// If it's missing or can't be used, install the CLI instead: a few seconds
// slower, but a build never fails because of the template.
//
// persistent: false, so the sandbox is thrown away when stopped. Rejected:
// the default (persistent), which saves the disk on stop; nothing in it is
// worth keeping, and it would hold the rep's app code.
//
// Decision: Sandbox's managed AI Gateway credentials. The sandbox only ever
// holds a placeholder key; the firewall adds the real, short-lived credential
// to requests as they leave for AI Gateway. Sandbox also writes Claude Code's
// settings to point at AI Gateway (tested: it works for our own install too).
// Rejected: passing our AI Gateway key into the sandbox. Part of the agent's
// prompt comes from web research, so a page could try to instruct an agent
// that has a shell; there should be no real key in there for it to find.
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

// The tools every build needs: the Retool CLI, Claude Code, and Retool's own
// `retool-ready` skill (its guide to how these apps are structured), installed
// where Claude Code looks for skills.
export async function installTools(sandbox: Sandbox) {
  await runInSandbox(sandbox, "install the Retool CLI", "pnpm", ["add", "-g", "@tryretool/cli"]);
  await runInSandbox(sandbox, "install Claude Code", "npm", ["install", "-g", "@anthropic-ai/claude-code"]);
  await runInSandbox(sandbox, "install Retool's skill", RETOOL, [
    "skill", "install", "retool-ready", "--agent", "claude-code",
  ]);
}

// Logs the CLI in to the Retool org. Runs at the start of every build and
// never during the snapshot, so the token is never saved into the template.
//
// The token goes in as an environment variable on this one command. Bash
// fills it in inside the sandbox, so the command's arguments (which the
// Sandbox API may store and return) only ever contain the text "$RETOOL_TOKEN".
// `--token` needs a value: despite Retool's docs, it doesn't read RETOOL_TOKEN.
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

// Creates the app in Retool from the starter template, then installs its
// packages and checks it builds. Returns the app's Retool ID.
//
// The name comes from a company the rep typed and a model-written title, so
// it's passed as a separate argument, never through a shell.
export async function createRetoolApp(sandbox: Sandbox, name: string) {
  const init = await runInSandbox(sandbox, "create the app", RETOOL, [
    "apps", "init", "--dir", APP_DIR, "--name", name, "--json",
  ]);
  await runInSandbox(sandbox, "install the app's packages", "pnpm", ["install"], { cwd: APP_DIR });
  await runInSandbox(sandbox, "check the app", RETOOL, ["check", "--json"], { cwd: APP_DIR });
  return readJson<{ appUuid: string }>(init, "create the app").appUuid;
}

// Starts the coding agent on the app, in the background, and returns its
// command ID. A build takes minutes, longer than one function should run, so
// the workflow checks on it with checkCodingAgent instead of waiting here.
//
// The prompt is passed as one argument, never through a shell (it contains a
// company name the rep typed and model-written text).
// --dangerously-skip-permissions: Claude Code normally asks before running
// commands, to protect your own computer. This is a throwaway sandbox with no
// secrets in it, which is exactly what it's for.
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

// How long one check waits for the agent to finish before answering "still
// working". Short, so a check is a quick look, not a long-running function.
const CHECK_WAIT_MS = 5 * 1000;

// Our own deadline: the agent's time limit plus a margin. If the agent hasn't
// reported finishing by then (say the sandbox died with it), give up.
const AGENT_DEADLINE_MS = AGENT_TIMEOUT_MS + 2 * 60 * 1000;

// Looks at the agent, waiting at most CHECK_WAIT_MS: null while it's still
// working, its cost and turn count when it finished, or an error if it failed.
//
// Decision: `wait()` with a short abort signal. A command looked up again by
// its ID has `exitCode: null` until you call `wait()` on it, even long after
// it exited (tested; the SDK docs say the same).
// Rejected: reading `exitCode` from getCommand, which never changes; our first
// smoke run polled it for hours after the agent and sandbox were gone.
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
    // 137 = killed, which here means it hit AGENT_TIMEOUT_MS (tested).
    if (finished.exitCode === 137) throw new Error("the coding agent ran out of time");
    throw new Error(`the coding agent failed (${summary.subtype ?? `exit ${finished.exitCode}`})`);
  }
  return { costUsd: summary.total_cost_usd ?? 0, turns: summary.num_turns ?? 0, model: AGENT_MODEL };
}

// Pushes the app to Retool and publishes it. Returns the live URL.
// `retool push` runs `retool check` first and refuses to push an app that
// fails it, so the agent's work is verified here, not taken on trust.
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

// Runs one command in the sandbox and returns its stdout.
// On failure it logs the full output and throws a short message, which the
// run page can show as the reason the build fell back to the mock app.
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
