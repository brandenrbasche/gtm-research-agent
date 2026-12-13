// Smoke test: can the Retool CLI create and publish an app from inside a
// Vercel Sandbox? Run with: npm run sandbox:smoke
//
// No coding agent and no skills yet. It publishes Retool's default starter app,
// so we learn what the CLI needs (login, network, npm) and how it reports the
// app URL before wiring it into the workflow.
//
// Needs in .env.local (from `vercel env pull`):
//   VERCEL_OIDC_TOKEN  lets the SDK create sandboxes; expires after 12 hours
//   RETOOL_HOST        e.g. yourorg.retool.com
//   RETOOL_TOKEN       Retool API token with the react_apps:write scope
//
// Docs: node_modules/@vercel/sandbox/README.md, https://vercel.com/docs/sandbox/sdk/javascript,
// https://docs.retool.com/build/apps/reference/cli

import { Sandbox } from "@vercel/sandbox";

const { RETOOL_HOST, RETOOL_TOKEN } = process.env;
if (!RETOOL_HOST || !RETOOL_TOKEN) {
  throw new Error("RETOOL_HOST and RETOOL_TOKEN must be set. Run `vercel env pull` first.");
}

const appName = `sandbox-smoke-${Date.now()}`;

// Decision: Node 22 image, because the Retool CLI requires Node 22; it also
// ships pnpm, which the CLI installs with. Rejected: the default "universal"
// image (Node 24 plus coding agents we don't need yet).
//
// Decision: persistent: false, so the sandbox is thrown away when stopped.
// Rejected: the default (persistent), which snapshots the disk on stop; a
// smoke test has nothing worth keeping.
//
// Network is left open (the default) for this test: Retool's docs don't list
// which hosts the CLI talks to. Locking it down comes with real provisioning.
const sandbox = await Sandbox.create({
  image: "vercel/sandbox/node:22",
  persistent: false,
  timeout: 15 * 60 * 1000, // 15 minutes; Hobby allows up to 45
  env: {
    RETOOL_HOST, // not a secret, so every command can see it
    PNPM_HOME: "/home/vercel-sandbox/.pnpm", // where pnpm puts global installs
  },
});
console.log(`Sandbox ${sandbox.name} created`);

try {
  await run("versions", "node --version && pnpm --version && whoami && pwd");
  await run("install the Retool CLI", "pnpm add -g @tryretool/cli && retool --version");

  // The token goes in as an environment variable on this one command only.
  // Rejected: putting its value in the command's arguments. The Sandbox docs
  // warn that arguments can be stored and returned by the API; env values aren't.
  // `--token` needs a value (despite the docs, it didn't fall back to
  // RETOOL_TOKEN), so bash fills it in inside the sandbox: the arguments the
  // API sees contain the text "$RETOOL_TOKEN", never the token itself.
  await run("log in to Retool", 'retool auth login --token "$RETOOL_TOKEN"', { RETOOL_TOKEN });
  await run("check the login", "retool auth status --json");

  await run("create the app", `retool apps init --dir app --name ${appName} --json`);
  await run("install the app's packages", "cd app && pnpm install");
  await run("validate the app", "cd app && retool check --json");
  await run("push it to Retool", "cd app && retool push --wait --json");
  await run("publish it", `cd app && retool publish --identifier ${appName} --wait --json`);
} finally {
  await sandbox.stop();
  console.log("Sandbox stopped");
}

// Runs one shell command in the sandbox and prints its output, with the
// Retool token blanked out in case the CLI ever echoes it. Stops on failure.
async function run(label: string, command: string, env: Record<string, string> = {}) {
  console.log(`\n=== ${label}`);
  const startedAt = Date.now();
  const result = await sandbox.runCommand({
    cmd: "bash",
    // Put pnpm's global bin folder on PATH so `retool` can be found.
    args: ["-lc", `export PATH="$PNPM_HOME:$PATH" && ${command}`],
    env,
  });
  const output = (await result.output("both")).replaceAll(RETOOL_TOKEN!, "[RETOOL_TOKEN]");
  console.log(output.trim());
  console.log(`--- exit ${result.exitCode} in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  if (result.exitCode !== 0) {
    throw new Error(`"${label}" failed`);
  }
}
