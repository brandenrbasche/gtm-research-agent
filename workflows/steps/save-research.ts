// Saves the run's results to Postgres, so they outlive Workflow's own copy.
// The SQL lives in lib/research-runs.ts; these are the durable steps around it.
// A failed write throws, and Workflow retries the step like any other.
//
// Decision: these steps don't report progress to the run page.
// Rejected: showing "saving" rows next to the research steps. Saving is
// bookkeeping, and a few-millisecond row would only add noise for the rep.

import { updateRunEnd, upsertResearchRun } from "@/lib/research-runs";
import type { ProvisionedApp } from "@/lib/progress-events";

export async function saveResearch(run: Parameters<typeof upsertResearchRun>[0]) {
  "use step";
  await upsertResearchRun(run);
}

export async function saveRunEnd(
  runId: string,
  pickedIndex: number | null,
  app: ProvisionedApp | null,
) {
  "use step";
  await updateRunEnd(runId, pickedIndex, app);
}
