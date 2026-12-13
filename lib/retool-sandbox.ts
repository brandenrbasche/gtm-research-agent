// Running the Retool CLI inside a Vercel Sandbox. Shared by the workflow steps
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
// ships pnpm, which the CLI installs with. Rejected: the default "universal"
// image (Node 24 plus coding agents we don't use yet).
const IMAGE = "vercel/sandbox/node:22";

// The image already puts pnpm's global bin folder (/vercel/.global/pnpm/bin)
// on PATH, so a global install of the CLI can be run as plain `retool`.
const RETOOL = "retool";
const APP_DIR = "/vercel/app";

// 15 minutes: a build took about 75 seconds in testing. If a run dies without
// stopping its sandbox, this is when Vercel stops it. Hobby allows up to 45.
const TIMEOUT_MS = 15 * 60 * 1000;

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
export async function createRetoolSandbox(snapshotId = process.env.SANDBOX_SNAPSHOT_ID) {
  const common = { persistent: false, timeout: TIMEOUT_MS };

  if (snapshotId) {
    try {
      return await Sandbox.create({ ...common, source: { type: "snapshot", snapshotId } });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`Couldn't start from the template snapshot (${reason}); installing the CLI instead`);
    }
  }

  const sandbox = await Sandbox.create({ ...common, image: IMAGE });
  try {
    await installRetoolCli(sandbox);
  } catch (error) {
    await sandbox.stop();
    throw error;
  }
  return sandbox;
}

export async function installRetoolCli(sandbox: Sandbox) {
  await runInSandbox(sandbox, "install the Retool CLI", "pnpm", ["add", "-g", "@tryretool/cli"]);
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

// Pushes the app to Retool and publishes it. Returns the live URL.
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
