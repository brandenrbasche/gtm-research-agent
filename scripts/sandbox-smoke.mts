// Smoke test: can the Retool CLI create and publish an app from inside a
// Vercel Sandbox? Run with: npm run sandbox:smoke
//
// It calls the same functions the workflow's build steps call
// (lib/retool-sandbox.ts), outside the workflow, so a Sandbox or Retool problem
// can be tested on its own. It publishes Retool's starter app as
// "sandbox-smoke-<time>"; delete it in Retool afterwards.
//
// Needs in .env.local (from `vercel env pull`):
//   VERCEL_OIDC_TOKEN    lets the SDK create sandboxes; expires after 12 hours
//   RETOOL_HOST          e.g. yourorg.retool.com
//   RETOOL_TOKEN         Retool API token with the react_apps:write scope
//   SANDBOX_SNAPSHOT_ID  optional; without it the CLI is installed each time

import {
  createRetoolApp,
  createRetoolSandbox,
  loginToRetool,
  publishRetoolApp,
} from "../lib/retool-sandbox.ts";

const name = `sandbox-smoke-${Date.now()}`;
const startedAt = Date.now();

const sandbox = await createRetoolSandbox();
console.log(`Sandbox ${sandbox.name} created`);

try {
  await loginToRetool(sandbox);
  const appUuid = await createRetoolApp(sandbox, name);
  console.log(`Created app ${appUuid}`);
  const url = await publishRetoolApp(sandbox, name);
  console.log(`\nLive: ${url}`);
  console.log(`Total: ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
} finally {
  await sandbox.stop();
  console.log("Sandbox stopped");
}
