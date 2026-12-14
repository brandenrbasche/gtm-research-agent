// /runs/:runId — the run page. The run ID in the URL is the only state,
// so a refresh or a shared link lands on the same run.
//
// Cache Components is on, so the run ID is only known at request time.
// Next.js requires reading it inside <Suspense>; everything outside it is
// served as a static shell straight away, and the skeleton below holds the
// page's shape until the run streams in.
//
// Decision: cache finished runs, not live ones. A finished run (built,
// expired or cancelled) never changes, so after its first visit Vercel keeps
// the rendered page and later visitors skip the database. A live run changes
// every second, so its lookup is cached for seconds only, which keeps it out
// of the kept page. Nothing clears the cache: a finished run never changes,
// and each deploy starts with an empty cache.
// Rejected: no caching (every visit queries Postgres for data that can't
// change); one lifetime for every run (a live run would show stale steps).
// Doc: node_modules/next/dist/docs/app/guides/incremental-static-regeneration-cache-components.md
// and app/api-reference/functions/cacheLife.md ("Conditional cache lifetimes")

import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getResearchRun, type RunStatus } from "@/lib/research-runs";
import { RunView } from "./run-view";

// Next.js keeps a run's rendered page only if the route lists at least one
// run ID at build time, to practise rendering it. No real run exists then,
// so this is a placeholder: it renders as "Run not found". Every real run is
// kept on its first visit instead.
// Doc: node_modules/next/dist/docs/app/guides/migrating-to-cache-components.md
// ("generateStaticParams must return at least one param")
export async function generateStaticParams() {
  return [{ runId: "example" }];
}

export default function RunPage({ params }: PageProps<"/runs/[runId]">) {
  return (
    <Suspense fallback={<RunSkeleton />}>
      {params.then(({ runId }) => (
        <RunContent runId={runId} />
      ))}
    </Suspense>
  );
}

// Decision: a run that is over (built, expired or cancelled) is drawn from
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

const FINISHED: RunStatus[] = ["built", "expired", "cancelled"];

// If the database can't be reached, fall back to the live stream rather than
// failing the page: a run from the last day still shows from there.
async function getSavedRunOrNull(runId: string) {
  "use cache";

  try {
    const run = await getResearchRun(runId);
    // "max" keeps a finished run for good; "seconds" re-reads a live or
    // not-yet-saved run on nearly every visit.
    if (run && FINISHED.includes(run.status)) cacheLife("max");
    else cacheLife("seconds");
    return run;
  } catch (error) {
    console.error("Could not read the saved run from Postgres:", error);
    cacheLife("seconds"); // don't keep an outage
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
