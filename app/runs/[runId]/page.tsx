// /runs/:runId — the run page. The run ID in the URL is the only state,
// so a refresh, a shared link or a sign-in redirect lands on the same run.
//
// Cache Components is on, so the run ID is only known at request time.
// Next.js requires reading it inside <Suspense>; everything outside it is
// served as a static shell straight away.

import { Suspense } from "react";
import { getResearchRun } from "@/lib/research-runs";
import { RunView } from "./run-view";
import { SavedRunView } from "./saved-run-view";

export default function RunPage({ params }: PageProps<"/runs/[runId]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Account research</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading run…</p>}>
        {params.then(({ runId }) => (
          <RunContent runId={runId} />
        ))}
      </Suspense>
    </main>
  );
}

// Decision: a run that is over (app built, or the pick expired) is shown from
// Postgres; anything else follows the live stream. Workflow deletes a finished
// run's data after a day on Hobby, but the saved row stays.
// A run waiting for a pick stays live, so the rep can still pick.
// Rejected: always reading Postgres, which can't show steps as they happen.
async function RunContent({ runId }: { runId: string }) {
  const saved = await getSavedRunOrNull(runId);
  if (saved && saved.status !== "waiting-for-pick") {
    return <SavedRunView run={saved} />;
  }
  return <RunView runId={runId} />;
}

// If the database can't be reached, fall back to the live stream rather than
// failing the page: a run from the last day still shows from there.
async function getSavedRunOrNull(runId: string) {
  try {
    return await getResearchRun(runId);
  } catch (error) {
    console.error("Could not read the saved run from Postgres:", error);
    return null;
  }
}
