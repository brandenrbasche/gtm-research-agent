// The SQL for saved runs (tables in db/schema.sql).
//
// Why Postgres at all: Workflow keeps a finished run's data for only a day on
// Hobby (7 on Pro). This table keeps the result, so a run's page keeps working.
//
// JSON values are sent as strings and cast with ::jsonb. A JS array sent as-is
// would become a Postgres array, not JSON.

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

// One saved run with its steps (from run_steps, in the same query), or null if
// it was never saved: still running, or failed before the use cases.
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

// Called once the use cases exist. An upsert, so a retried step overwrites the
// same row instead of failing on a duplicate run ID.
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

// Called when the run ends: with the built app, or nulls if the pick timed out.
// Safe to repeat.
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

// Called by the cancel route. A run cancelled before it was saved has no row,
// so nothing changes.
export async function markRunCancelled(runId: string) {
  await db()`
    UPDATE research_runs SET status = 'cancelled', updated_at = now()
    WHERE run_id = ${runId}
  `;
}

// Called as each step finishes. An upsert, so a retried step keeps its latest row.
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
