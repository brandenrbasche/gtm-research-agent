// Step 4: start a sandbox, create the Retool app, have the coding agent build
// the use case, then publish. Falls back to a mock link if any part fails.
//
// Not a step itself: it only orders steps, so it follows the workflow rules
// (no I/O of its own).

import type { Sandbox } from "@vercel/sandbox";
import { sleep } from "workflow";
import type { ProvisionedApp } from "@/lib/progress-events";
import type { UseCase } from "@/lib/use-cases";
import { buildRetoolAppPrompt } from "@/prompts/build-retool-app";
import { checkAgent, createApp, publishApp, startAgent, startSandbox } from "./steps/build-retool-app";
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

    // Decision: start the agent, then check every 15 seconds and sleep in between.
    // A sleeping run uses no compute, and no function stays open during the build.
    // Rejected: one step that waits for the agent, which could hit the function
    // time limit and would restart the build if a deploy landed mid-way.
    // The loop always ends: Sandbox stops the agent at 20 minutes.
    const agent = await startAgent(sandbox, buildRetoolAppPrompt(input.companyName, input.useCase));
    while (!(await checkAgent(sandbox, agent.cmdId, agent.startedAt))) {
      await sleep("15s");
    }

    return await publishApp(sandbox, identifier);
  } catch (error) {
    // Decision: a failed build falls back to a mock link with the reason.
    // Rejected: failing the run, which leaves the rep with no app and no reason.
    console.error("Retool build failed; using the mock app:", error);
    return await mockAppFallback(identifier, readableReason(error));
  } finally {
    // Always stop the sandbox. If stopping fails, its own timeout stops it
    // later, so don't fail the run over it.
    if (sandbox) {
      await sandbox.stop().catch((error: unknown) => console.error("Couldn't stop the sandbox:", error));
    }
  }
}

// Workflow wraps step errors as `Step "<id>" failed after N retries: <message>`.
// The rep only needs the message.
function readableReason(error: unknown) {
  const message = error instanceof Error ? error.message : "unknown error";
  return message.replace(/^Step ".*?" failed after \d+ retries: /, "");
}

// The app's URL slug in Retool, e.g. "design-review-queue-x7k2m9". The run ID
// suffix keeps it unique when two runs pick the same title.
function appIdentifier(title: string, runId: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${slug}-${runId.slice(-6).toLowerCase()}`;
}
