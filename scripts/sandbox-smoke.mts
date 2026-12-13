// Smoke test: can a coding agent build a Retool app inside a Vercel Sandbox,
// and can the Retool CLI publish it? Run with: npm run sandbox:smoke
//
// It calls the same functions the workflow's build steps call
// (lib/retool-sandbox.ts) and the same prompt (prompts/build-retool-app.ts),
// outside the workflow, so a Sandbox, agent or Retool problem can be tested on
// its own. It uses an invented sample use case and publishes the app as
// "sandbox-smoke-<time>"; delete it in Retool afterwards. Costs one agent run.
//
// Needs in .env.local (from `vercel env pull`):
//   VERCEL_OIDC_TOKEN    lets the SDK create sandboxes; expires after 12 hours
//   RETOOL_HOST          e.g. yourorg.retool.com
//   RETOOL_TOKEN         Retool API token with the react_apps:write scope
//   SANDBOX_SNAPSHOT_ID  optional; without it the tools are installed each time

import { setTimeout as sleep } from "node:timers/promises";
import {
  checkCodingAgent,
  createRetoolApp,
  createRetoolSandbox,
  loginToRetool,
  publishRetoolApp,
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

  const url = await publishRetoolApp(sandbox, name);
  console.log(`\nLive: ${url}`);
  console.log(`Total: ${elapsed()}`);
} finally {
  await sandbox.stop();
  console.log("Sandbox stopped");
}
