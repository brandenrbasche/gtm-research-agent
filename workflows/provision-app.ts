// Step 4 of the run, in order: start a sandbox, create the Retool app,
// publish it. Falls back to a mock link if any part fails for good.
//
// This runs in the workflow, not as a step: it only orders the steps, so it
// follows the workflow rules (no I/O of its own). The steps it calls are in
// ./steps/build-retool-app.ts and ./steps/mock-app-fallback.ts.

import type { Sandbox } from "@vercel/sandbox";
import type { ProvisionedApp } from "@/lib/progress-events";
import type { UseCase } from "@/lib/use-cases";
import { createApp, publishApp, startSandbox } from "./steps/build-retool-app";
import { mockAppFallback } from "./steps/mock-app-fallback";

export async function provisionApp(input: {
  runId: string;
  companyName: string;
  useCase: UseCase;
  useCaseIndex: number;
}): Promise<ProvisionedApp> {
  const name = `${input.companyName}: ${input.useCase.title}`;
  const identifier = appIdentifier(input.useCase.title, input.runId);

  let sandbox: Sandbox | undefined;
  try {
    sandbox = await startSandbox(input.useCaseIndex);
    await createApp(sandbox, name);
    return await publishApp(sandbox, identifier);
  } catch (error) {
    // Decision: a failed build falls back to a mock link with the reason.
    // Rejected: failing the run, which would leave the rep with research but
    // no app and no explanation. The full error is in the function logs.
    console.error("Retool build failed; using the mock app:", error);
    return await mockAppFallback(identifier, readableReason(error));
  } finally {
    // Stop the sandbox whatever happened. Stopping is itself a step (the SDK
    // makes Sandbox methods steps), so it's retried like one. If it still
    // fails, the sandbox's own timeout stops it, so don't fail the run.
    if (sandbox) {
      await sandbox.stop().catch((error: unknown) => console.error("Couldn't stop the sandbox:", error));
    }
  }
}

// Workflow wraps a step's error as `Step "<internal step id>" failed after N
// retries: <our message>`. The rep only needs our message, e.g.
// `"create the app" failed (exit 1)`.
function readableReason(error: unknown) {
  const message = error instanceof Error ? error.message : "unknown error";
  return message.replace(/^Step ".*?" failed after \d+ retries: /, "");
}

// The app's URL slug in Retool, e.g. "design-review-queue-x7k2m9".
// Ends with part of the run ID so it's unique in the Retool org even when two
// runs pick a use case with the same title.
function appIdentifier(title: string, runId: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${slug}-${runId.slice(-6).toLowerCase()}`;
}
