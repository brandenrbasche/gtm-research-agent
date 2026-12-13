-- The app's tables. Run with: npm run db:migrate
--
-- Safe to run again: IF NOT EXISTS skips anything that's already there.
-- Each statement ends with a semicolon at the end of a line. The migrate
-- script sends them one at a time, because Neon's HTTP driver takes one
-- statement per request. Keep semicolons out of comments.

-- One row per research run.
--
-- Decision: one row per run, with the pyramid, use cases and app stored as JSON.
-- Rejected: separate tables for pyramid items and use cases. We always read a
-- whole run at once and never query inside it, so joins would add work for nothing.
CREATE TABLE IF NOT EXISTS research_runs (
  run_id        text PRIMARY KEY,          -- the Workflow run ID, also in the page URL
  company_name  text NOT NULL,             -- what the rep typed
  status        text NOT NULL,             -- allowed values: the constraint below
  sources       jsonb NOT NULL,            -- web sources found: [{ title, url }]
  pyramid       jsonb NOT NULL,            -- the Value Pyramid
  use_cases     jsonb NOT NULL,            -- the four proposed use cases
  picked_index  integer,                   -- which use case the rep built, null until picked
  app           jsonb,                     -- the built demo app: { url, mode }, null until built
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- The statuses a run can have. Dropped and added again, so running this file
-- updates the list on a database that already has the table.
-- Decision: a CHECK on a text column. Rejected: a Postgres enum type, which
-- needs its own ALTER TYPE statements to change.
ALTER TABLE research_runs DROP CONSTRAINT IF EXISTS research_runs_status_check;
ALTER TABLE research_runs ADD CONSTRAINT research_runs_status_check
  CHECK (status IN ('waiting-for-pick', 'built', 'expired', 'cancelled'));

-- One row per finished step of a run: how long it took and, for model steps,
-- which model answered and what it cost. Each step writes its row as it
-- finishes (workflows/report-progress.ts), so a finished run's page can still
-- show its activity after Workflow's own copy of the run expires.
--
-- Decision: its own table. Rejected: a column on research_runs, whose row
-- only exists once the use cases are saved, after three steps have finished.
CREATE TABLE IF NOT EXISTS run_steps (
  run_id       text NOT NULL,              -- the Workflow run ID
  step         text NOT NULL,              -- the step's name, e.g. "buildPyramid"
  ms           integer NOT NULL,           -- how long the step took
  attempt      integer NOT NULL,           -- 1, or more if Workflow retried the step
  model_call   jsonb,                      -- { model, provider, cost, ms, failedModels }, null if no model
  finished_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (run_id, step)               -- a step that finishes twice keeps its latest row
);
