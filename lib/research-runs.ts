// Saved research runs: the SQL for the research_runs table (see db/schema.sql).
//
// Why Postgres at all: Workflow keeps a finished run's data for only a day on
// Hobby (7 on Pro). This table keeps the result, so a run's page keeps working.
//
// JSON values are passed as strings and cast with ::jsonb. Passing a JS array
// directly would make the driver send a Postgres array, not JSON.

import { db } from "./db";
import type { ModelCallInfo, ProvisionedApp, Source } from "./progress-events";
import type { Pyramid } from "./pyramid";
import type { UseCase } from "./use-cases";

// Matches the CHECK on research_runs.status in db/schema.sql.
export type RunStatus = "waiting-for-pick" | "built" | "expired" | "cancelled";

export const RUN_STATUS_LABELS: Record<RunStatus, string> = {
  "waiting-for-pick": "Waiting for a pick",
  built: "App built",
  expired: "Expired",
  cancelled: "Cancelled",
};

export type SavedRun = {
  runId: string;
  companyName: string;
  status: RunStatus;
  sources: Source[];
  pyramid: Pyramid;
  useCases: UseCase[];
  pickedIndex: number | null;
  app: ProvisionedApp | null;
  steps: SavedStep[]; // from run_steps, in the order they finished
  createdAt: Date;
};

// One finished step, as saved in run_steps.
export type SavedStep = {
  step: string;
  ms: number;
  attempt: number;
  modelCall: ModelCallInfo | null;
};

export type RecentRun = Pick<SavedRun, "runId" | "companyName" | "status" | "createdAt">;

// One saved run, or null if this run was never saved (still in progress,
// failed before the use cases, or started before saving existed).
// Its steps come from run_steps in the same query, as one JSON list.
// The driver turns jsonb columns back into objects and timestamps into Dates.
export async function getResearchRun(runId: string): Promise<SavedRun | null> {
  const rows = await db()`
    SELECT
      r.run_id       AS "runId",
      r.company_name AS "companyName",
      r.status,
      r.sources,
      r.pyramid,
      r.use_cases    AS "useCases",
      r.picked_index AS "pickedIndex",
      r.app,
      r.created_at   AS "createdAt",
      (
        SELECT coalesce(
          jsonb_agg(
            jsonb_build_object('step', s.step, 'ms', s.ms, 'attempt', s.attempt, 'modelCall', s.model_call)
            ORDER BY s.finished_at
          ),
          '[]'::jsonb
        )
        FROM run_steps s
        WHERE s.run_id = r.run_id
      ) AS steps
    FROM research_runs r
    WHERE r.run_id = ${runId}
  `;
  return (rows[0] as SavedRun | undefined) ?? null;
}

// The newest runs, for the home page list.
export async function listRecentRuns(limit = 10): Promise<RecentRun[]> {
  const rows = await db()`
    SELECT
      run_id       AS "runId",
      company_name AS "companyName",
      status,
      created_at   AS "createdAt"
    FROM research_runs
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
  return rows as RecentRun[];
}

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
  const status: RunStatus = app ? "built" : "expired";
  await db()`
    UPDATE research_runs SET
      status = ${status},
      picked_index = ${pickedIndex},
      app = ${app ? JSON.stringify(app) : null}::jsonb,
      updated_at = now()
    WHERE run_id = ${runId}
  `;
}

// Called by the cancel route. A run cancelled before its research was saved
// has no row, so this changes nothing for it.
export async function markRunCancelled(runId: string) {
  await db()`
    UPDATE research_runs SET status = 'cancelled', updated_at = now()
    WHERE run_id = ${runId}
  `;
}

// Called by each step as it finishes. An upsert, so a step that finishes a
// second time (Workflow retried it after it reported) keeps its latest row.
export async function recordFinishedStep(step: {
  runId: string;
  step: string;
  ms: number;
  attempt: number;
  modelCall: ModelCallInfo | null;
}) {
  await db()`
    INSERT INTO run_steps (run_id, step, ms, attempt, model_call)
    VALUES (
      ${step.runId},
      ${step.step},
      ${step.ms},
      ${step.attempt},
      ${step.modelCall ? JSON.stringify(step.modelCall) : null}::jsonb
    )
    ON CONFLICT (run_id, step) DO UPDATE SET
      ms = EXCLUDED.ms,
      attempt = EXCLUDED.attempt,
      model_call = EXCLUDED.model_call,
      finished_at = now()
  `;
}
