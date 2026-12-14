// Saves the run to Postgres so it outlives Workflow's copy. A failed write
// throws and Workflow retries the step. The SQL is in lib/research-runs.ts.
//
// Decision: no progress rows for saving. Rejected: "saving" rows on the run
// page, which are bookkeeping and only add noise for the rep.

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
