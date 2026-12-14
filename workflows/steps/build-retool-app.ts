// Step 4's parts. Each is its own step, so a failure only retries that part
// and the rep sees each part on the run page. The order and fallback are in
// ../provision-app.ts; the Retool CLI commands are in lib/retool-sandbox.ts.
//
// The Sandbox object can be passed between steps: the next step reconnects to
// the same sandbox.
// Doc: node_modules/workflow/docs/cookbook/integrations/sandbox.mdx

import type { Sandbox } from "@vercel/sandbox";
import type { ProvisionedApp } from "@/lib/progress-events";
import {
  checkCodingAgent,
  createRetoolApp,
  createRetoolSandbox,
  loginToRetool,
  publishRetoolApp,
  startCodingAgent,
} from "@/lib/retool-sandbox";
import { reportProgress } from "../report-progress";

// Starts a sandbox with the Retool CLI and logs in to Retool.
export async function startSandbox(pickedUseCaseIndex: number): Promise<Sandbox> {
  "use step";

  const startedAt = Date.now();
  // The pick rides on this event, so every open tab shows which card was chosen.
  await reportProgress({ step: "startSandbox", status: "started", pickedUseCaseIndex });

  const sandbox = await createRetoolSandbox();
  try {
    await loginToRetool(sandbox);
  } catch (error) {
    await sandbox.stop(); // don't leave a sandbox running behind a failed attempt
    throw error;
  }

  await reportProgress({ step: "startSandbox", status: "finished", ms: Date.now() - startedAt });
  return sandbox;
}

// Creates the app in Retool from the starter template and checks it builds.
export async function createApp(sandbox: Sandbox, name: string): Promise<void> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "createApp", status: "started" });
  await createRetoolApp(sandbox, name);
  await reportProgress({ step: "createApp", status: "finished", ms: Date.now() - startedAt });
}
// Decision: no retries. Each `retool apps init` creates a new app, so a retry
// would leave a half-made one behind; a failure goes to the mock fallback.
// Rejected: the default 3 retries (up to 3 orphaned apps).
createApp.maxRetries = 0;

// The coding agent shows as one row on the run page, fed by startAgent and
// then by each checkAgent.

// Starts the coding agent in the background and returns right away: a build
// takes minutes.
export async function startAgent(sandbox: Sandbox, prompt: string) {
  "use step";

  await reportProgress({ step: "codingAgent", status: "started" });
  const cmdId = await startCodingAgent(sandbox, prompt);
  return { cmdId, startedAt: Date.now() };
}
// No retries either: a retry could start a second agent on the same files.
startAgent.maxRetries = 0;

// Checks the agent once and returns true when it's done. Safe to retry. After
// a deploy or crash, the next check reconnects to the same command by its ID.
export async function checkAgent(sandbox: Sandbox, cmdId: string, startedAt: number): Promise<boolean> {
  "use step";

  const ms = Date.now() - startedAt;
  const result = await checkCodingAgent(sandbox, cmdId, startedAt);
  if (!result) {
    await reportProgress({ step: "codingAgent", status: "progress", note: `still building · ${formatElapsed(ms)}` });
    return false;
  }

  await reportProgress({
    step: "codingAgent",
    status: "finished",
    ms,
    // The cost is the agent's own total for the build, as Claude Code reports it.
    modelCall: { model: result.model, provider: "AI Gateway (Claude Code)", cost: result.costUsd, ms, failedModels: [] },
  });
  return true;
}

function formatElapsed(ms: number) {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

// Pushes and publishes the app, and returns its link. Safe to retry: a second
// push adds a commit, and publishing again republishes the same app.
export async function publishApp(sandbox: Sandbox, identifier: string): Promise<ProvisionedApp> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "publishApp", status: "started" });
  const url = await publishRetoolApp(sandbox, identifier);
  const app: ProvisionedApp = { url, mode: "retool" };
  await reportProgress({ step: "publishApp", status: "finished", ms: Date.now() - startedAt, app });
  return app;
}
