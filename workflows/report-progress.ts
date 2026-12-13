// Writes one progress event to the current run's stream.
// Call it only from inside a "use step" function: the workflow function
// itself is not allowed to write to streams, because it is replayed.
//
// Decision: each step reports its own start and finish.
// Rejected: separate reporting steps called by the orchestrator, which would
// keep steps pure but double the step count and clutter research-account.ts.
// A side effect we want: a retried step reports "started" a second time,
// so retries are visible on the run page.

import { getWritable } from "workflow";
import type { StepEvent } from "@/lib/progress-events";

export async function reportProgress(event: Omit<StepEvent, "type">) {
  const writer = getWritable<StepEvent>().getWriter();
  try {
    await writer.write({ type: "step", ...event });
  } finally {
    // Always release the lock, or the function running the step cannot finish.
    writer.releaseLock();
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
