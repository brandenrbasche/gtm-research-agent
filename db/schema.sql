-- One row per research run. Run with: npm run db:migrate
--
-- Keep this file to ONE statement: Neon's HTTP driver sends one statement
-- per request. Safe to run again: IF NOT EXISTS skips a table that's there.
--
-- Decision: one row per run, with the pyramid, use cases and app stored as JSON.
-- Rejected: separate tables for pyramid items and use cases. We always read a
-- whole run at once and never query inside it, so joins would add work for nothing.

CREATE TABLE IF NOT EXISTS research_runs (
  run_id        text PRIMARY KEY,          -- the Workflow run ID, also in the page URL
  company_name  text NOT NULL,             -- what the rep typed
  status        text NOT NULL CHECK (status IN ('waiting-for-pick', 'built', 'expired')),
  sources       jsonb NOT NULL,            -- web sources found: [{ title, url }]
  pyramid       jsonb NOT NULL,            -- the Value Pyramid
  use_cases     jsonb NOT NULL,            -- the four proposed use cases
  picked_index  integer,                   -- which use case the rep built; null until picked
  app           jsonb,                     -- the built demo app: { url, mode }; null until built
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
)
