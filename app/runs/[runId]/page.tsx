// /runs/:runId — the run page. The run ID in the URL is the only state,
// so a refresh or a shared link lands on the same run.
//
// Cache Components is on, so the run ID is only known at request time.
// Next.js requires reading it inside <Suspense>; everything outside it is
// served as a static shell straight away, and the skeleton below holds the
// page's shape until the run streams in.

import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getResearchRun } from "@/lib/research-runs";
import { RunView } from "./run-view";

export default function RunPage({ params }: PageProps<"/runs/[runId]">) {
  return (
    <Suspense fallback={<RunSkeleton />}>
      {params.then(({ runId }) => (
        <RunContent runId={runId} />
      ))}
    </Suspense>
  );
}

// Decision: a run that is over (app built, or the pick expired) is drawn from
// Postgres; anything else follows the live stream. Workflow deletes a finished
// run's data after a day on Hobby, but the saved row stays.
// A run waiting for a pick stays live, so the rep can still pick.
// Rejected: always reading Postgres, which can't show steps as they happen.
//
// Keyed by run ID so moving between runs starts fresh, with no leftovers.
async function RunContent({ runId }: { runId: string }) {
  const saved = await getSavedRunOrNull(runId);
  const over = saved && saved.status !== "waiting-for-pick" ? saved : null;
  return <RunView key={runId} runId={runId} saved={over} />;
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

// The page's shape while the saved row is read: same columns, same header.
function RunSkeleton() {
  return (
    <div className="flex min-h-full flex-col lg:flex-row" aria-label="Loading run">
      <div className="min-w-0 flex-1 px-6 py-8 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-5 w-32" />
          </div>
          <Skeleton className="h-4 w-full" />
        </div>
      </div>
      <div className="border-t border-line bg-surface lg:h-dvh lg:w-80 lg:shrink-0 lg:border-t-0 lg:border-l">
        <h2 className="flex h-12 items-center px-4 font-medium">Activity</h2>
      </div>
    </div>
  );
}
