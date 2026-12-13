// Writes one progress event to the current run's stream.
// Call it only from inside a "use step" function: the workflow function
// itself is not allowed to write to streams, because it is replayed.
//
// Decision: each step reports its own start and finish.
// Rejected: separate reporting steps called by the orchestrator, which would
// keep steps pure but double the step count and clutter research-account.ts.
// A side effect we want: a retried step reports "started" a second time,
// so retries are visible on the run page.

import { getStepMetadata, getWorkflowMetadata, getWritable } from "workflow";
import type { StepEvent } from "@/lib/progress-events";
import { recordFinishedStep } from "@/lib/research-runs";

export async function reportProgress(event: Omit<StepEvent, "type">) {
  const writer = getWritable<StepEvent>().getWriter();
  try {
    await writer.write({ type: "step", ...event });
  } finally {
    // Always release the lock, or the function running the step cannot finish.
    writer.releaseLock();
  }

  if (event.status === "finished") {
    await saveFinishedStep(event);
  }
}

// Keeps a copy of each finished step in Postgres (run_steps), so a finished
// run's page can still show its activity after Workflow's copy expires.
// Written after the stream event, so the page never waits on the database.
//
// Decision: a failed save is logged, not thrown. Rejected: failing the step,
// which would retry real work (a model call, a Retool build) over bookkeeping.
async function saveFinishedStep(event: Omit<StepEvent, "type">) {
  try {
    await recordFinishedStep({
      runId: getWorkflowMetadata().workflowRunId,
      step: event.step,
      ms: event.ms ?? 0,
      attempt: getStepMetadata().attempt,
      modelCall: event.modelCall ?? null,
    });
  } catch (error) {
    console.error(`Saving the "${event.step}" step to Postgres failed:`, error);
  }
}

// Closes the run's stream, which tells the run page the run is over.
// The docs say streams close on their own when a run completes, but in local
// testing the stream stayed open after the run finished, so we close it
// ourselves, as the Workflow SDK's own progress example does.
export async function closeProgressStream() {
  "use step";

  await getWritable().close();
}
