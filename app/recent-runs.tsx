// The sidebar's list of recent research: the newest saved runs, each linking
// to its run page.
//
// Decision: read the database on every request. This component sits inside
// <Suspense> in the sidebar, so the rest of the page still shows instantly.
// Rejected: caching the list with "use cache" and clearing it after each save.
// Always correct beats saving one small query, and it's one less moving part.
// Doc: node_modules/next/dist/docs/app/getting-started/fetching-data.md and
// messages/blocking-prerender-dynamic.md ("Wrap in or move into Suspense")

import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusDot, type Tone } from "@/components/ui/status-dot";
import { listRecentRuns, RUN_STATUS_LABELS, type RunStatus } from "@/lib/research-runs";
import { NavLink } from "./nav-link";

const STATUS_TONES: Record<RunStatus, Tone> = {
  "waiting-for-pick": "warn",
  built: "good",
  expired: "idle",
  cancelled: "idle",
};

export async function RecentRuns() {
  // Prerendering stops here, so the query only ever runs for a real request.
  // Without it, the build starts the query, Next.js cuts it off when the
  // prerender finishes, and the catch below mistakes that for an outage.
  // Doc: node_modules/next/dist/docs/app/api-reference/functions/connection.md
  await connection();

  // If the database is down, say so here instead of failing the whole page:
  // starting new research still works without it.
  let runs;
  try {
    runs = await listRecentRuns();
  } catch (error) {
    console.error("Could not load recent runs from Postgres:", error);
    return <p className="px-2 text-caption text-ink-faint">Unavailable right now</p>;
  }

  if (runs.length === 0) {
    return <p className="px-2 text-caption text-ink-faint">Nothing yet</p>;
  }

  return (
    <ul className="flex animate-enter flex-col">
      {runs.map((run) => (
        <li key={run.runId} title={RUN_STATUS_LABELS[run.status]}>
          <NavLink href={`/runs/${run.runId}`}>
            <StatusDot tone={STATUS_TONES[run.status]} />
            <span className="min-w-0 flex-1 truncate">{run.companyName}</span>
            <span className="text-caption text-ink-faint">{formatDate(run.createdAt)}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

// Shown while the list loads: rows the same height as the real ones.
export function RecentRunsSkeleton() {
  return (
    <ul className="flex flex-col" aria-label="Loading recent research">
      {["w-24", "w-32", "w-20", "w-28"].map((width) => (
        <li key={width} className="flex h-8 items-center gap-2 px-2">
          <Skeleton className="size-2 rounded-full" />
          <Skeleton className={`h-3 ${width}`} />
        </li>
      ))}
    </ul>
  );
}

// e.g. "Dec 12". UTC so the server always renders the same text.
function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}
