// Writes one progress event to the run's stream. Call it only from inside a
// step: the workflow function is replayed, so it can't write to streams.
//
// Decision: each step reports its own start and finish. A retried step reports
// "started" again, so retries show on the run page.
// Rejected: separate reporting steps, which would double the step count.

import { getStepMetadata, getWorkflowMetadata, getWritable } from "workflow";
import type { StepEvent } from "@/lib/progress-events";
import { recordFinishedStep } from "@/lib/research-runs";

export async function reportProgress(event: Omit<StepEvent, "type">) {
  const writer = getWritable<StepEvent>().getWriter();
  try {
    await writer.write({ type: "step", ...event });
  } finally {
    // Release the lock, or the step's function can't finish.
    writer.releaseLock();
  }

  if (event.status === "finished") {
    await saveFinishedStep(event);
  }
}

// Copies each finished step to Postgres (run_steps), so a finished run still
// shows its activity after Workflow's copy expires. Written after the stream
// event, so the page never waits on the database.
//
// Decision: a failed save is logged, not thrown. Rejected: failing the step,
// which would redo real work (a model call, a build) over bookkeeping.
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

// Closes the stream, which tells the run page the run is over. The docs say it
// closes on its own when the run ends, but locally it stayed open, so we close it.
export async function closeProgressStream() {
  "use step";

  await getWritable().close();
}
