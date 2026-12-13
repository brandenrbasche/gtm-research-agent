// Step 4 of the run: build a real Retool app for the picked use case, in a
// Vercel Sandbox. Split into three steps so a failure only retries the part
// that failed, and the rep sees each part on the run page.
// The order and the fallback live in workflows/provision-app.ts; the Retool
// CLI commands live in lib/retool-sandbox.ts.
//
// The Sandbox object is passed from step to step: @vercel/sandbox supports
// Workflow serialization, so the next step reconnects to the same sandbox.
// Doc: node_modules/workflow/docs/cookbook/integrations/sandbox.mdx

import type { Sandbox } from "@vercel/sandbox";
import type { ProvisionedApp } from "@/lib/progress-events";
import {
  createRetoolApp,
  createRetoolSandbox,
  loginToRetool,
  publishRetoolApp,
} from "@/lib/retool-sandbox";
import { reportProgress } from "../report-progress";

// Starts a sandbox with the Retool CLI and logs it in to Retool.
export async function startSandbox(pickedUseCaseIndex: number): Promise<Sandbox> {
  "use step";

  const startedAt = Date.now();
  // The started event carries the pick, so every open page shows which card
  // was chosen, including a second tab or a page reloaded after the pick.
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
// Decision: no retries. Every `retool apps init` creates a new app in Retool,
// so a retry would leave a half-made app behind. A failure goes straight to
// the mock fallback instead.
// Rejected: the default 3 retries, which could leave up to 3 orphaned apps.
createApp.maxRetries = 0;

// Pushes and publishes the app. Returns the live link.
// Normal retries: pushing again just adds a commit, and publishing again
// publishes the same app under the same identifier.
export async function publishApp(sandbox: Sandbox, identifier: string): Promise<ProvisionedApp> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "publishApp", status: "started" });
  const url = await publishRetoolApp(sandbox, identifier);
  const app: ProvisionedApp = { url, mode: "retool" };
  await reportProgress({ step: "publishApp", status: "finished", ms: Date.now() - startedAt, app });
  return app;
}
