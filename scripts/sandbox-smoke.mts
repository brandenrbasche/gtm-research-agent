// Smoke test: can a coding agent build a Retool app in a Vercel Sandbox, can we
// screenshot it, and can the Retool CLI publish it? Run with: npm run sandbox:smoke
//
// Calls the same functions and prompt as the workflow's build steps, outside
// the workflow, so a Sandbox, agent or Retool problem can be tested on its own.
// Publishes a made-up use case as "sandbox-smoke-<time>"; delete it in Retool
// afterwards. Costs one agent run. Saves the screenshot to your temp folder.
//
// Needs in .env.local (from `vercel env pull`):
//   VERCEL_OIDC_TOKEN    lets the SDK create sandboxes; expires after 12 hours
//   RETOOL_HOST          e.g. yourorg.retool.com
//   RETOOL_TOKEN         Retool API token with the react_apps:write scope
//   SANDBOX_SNAPSHOT_ID  optional; without it the tools are installed each time

import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
  checkCodingAgent,
  createRetoolApp,
  createRetoolSandbox,
  installBrowser,
  loginToRetool,
  publishRetoolApp,
  screenshotApp,
  startCodingAgent,
} from "../lib/retool-sandbox.ts";
import { buildRetoolAppPrompt } from "../prompts/build-retool-app.ts";

// Invented sample data, not from a real research run.
const prompt = buildRetoolAppPrompt("Northwind Freight", {
  title: "Late Shipment Triage Queue",
  whyItMatters: "Dispatchers lose hours each day finding which delayed loads need a call first.",
  users: "Dispatch team leads",
  whatItDoes: "Lists delayed shipments ranked by customer impact, with a detail panel and a button to mark one as handled.",
  dataItUses: ["shipments", "customers", "carrier ETAs"],
  capability: "Resolve delivery exceptions quickly",
});

const name = `sandbox-smoke-${Date.now()}`;
const startedAt = Date.now();
const elapsed = () => `${((Date.now() - startedAt) / 1000).toFixed(0)}s`;

const sandbox = await createRetoolSandbox();
console.log(`Sandbox ${sandbox.name} created`);

try {
  await loginToRetool(sandbox);
  await createRetoolApp(sandbox, name);

  // Installs while the agent works: about 2 minutes, or a few seconds if the
  // snapshot already has the browser. The result is checked before the
  // screenshot; the empty catch only stops Node exiting early if it fails.
  const browserReady = installBrowser(sandbox);
  browserReady.catch(() => {});

  const cmdId = await startCodingAgent(sandbox, prompt);
  const agentStartedAt = Date.now();
  console.log(`Agent started at ${elapsed()}`);
  let result = await checkCodingAgent(sandbox, cmdId, agentStartedAt);
  while (!result) {
    await sleep(15_000);
    console.log(`  agent still working (${elapsed()})`);
    result = await checkCodingAgent(sandbox, cmdId, agentStartedAt);
  }
  console.log(`Agent finished at ${elapsed()}: ${result.turns} turns, $${result.costUsd.toFixed(2)}`);

  await browserReady;
  const screenshotPath = join(tmpdir(), `${name}.png`);
  await writeFile(screenshotPath, await screenshotApp(sandbox));
  console.log(`Screenshot at ${elapsed()}: ${screenshotPath}`);

  const url = await publishRetoolApp(sandbox, name);
  console.log(`\nLive: ${url}`);
  console.log(`Total: ${elapsed()}`);
} finally {
  await sandbox.stop();
  console.log("Sandbox stopped");
}
