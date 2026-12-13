// Saved research runs: the SQL for the research_runs table (see db/schema.sql).
//
// Why Postgres at all: Workflow keeps a finished run's data for only a day on
// Hobby (7 on Pro). This table keeps the result, so a run's page keeps working.
//
// JSON values are passed as strings and cast with ::jsonb. Passing a JS array
// directly would make the driver send a Postgres array, not JSON.

import { db } from "./db";
import type { ProvisionedApp, Source } from "./progress-events";
import type { Pyramid } from "./pyramid";
import type { UseCase } from "./use-cases";

// Called once the four use cases exist, while the run waits for a pick.
// An upsert, so if Workflow retries the step after a write that did succeed,
// it overwrites the same row instead of failing on a duplicate run ID.
export async function upsertResearchRun(run: {
  runId: string;
  companyName: string;
  sources: Source[];
  pyramid: Pyramid;
  useCases: UseCase[];
}) {
  await db()`
    INSERT INTO research_runs (run_id, company_name, status, sources, pyramid, use_cases)
    VALUES (
      ${run.runId},
      ${run.companyName},
      'waiting-for-pick',
      ${JSON.stringify(run.sources)}::jsonb,
      ${JSON.stringify(run.pyramid)}::jsonb,
      ${JSON.stringify(run.useCases)}::jsonb
    )
    ON CONFLICT (run_id) DO UPDATE SET
      company_name = EXCLUDED.company_name,
      sources = EXCLUDED.sources,
      pyramid = EXCLUDED.pyramid,
      use_cases = EXCLUDED.use_cases,
      updated_at = now()
  `;
}

// Called when the run ends: with the built app, or with nulls if the pick
// timed out. Setting the same values twice is harmless, so retries are safe.
export async function updateRunEnd(
  runId: string,
  pickedIndex: number | null,
  app: ProvisionedApp | null,
) {
  const status = app ? "built" : "expired";
  await db()`
    UPDATE research_runs SET
      status = ${status},
      picked_index = ${pickedIndex},
      app = ${app ? JSON.stringify(app) : null}::jsonb,
      updated_at = now()
    WHERE run_id = ${runId}
  `;
}
