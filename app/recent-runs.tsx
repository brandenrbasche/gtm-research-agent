// The home page's "Recent research" list: the newest saved runs, each linking
// to its run page.
//
// Decision: read the database on every page load (this component sits inside
// <Suspense> on the home page, so the rest of the page still shows instantly).
// Rejected: caching the list with "use cache" and clearing it after each save.
// Always correct beats saving one small query, and it's one less moving part.
// Doc: node_modules/next/dist/docs/app/getting-started/fetching-data.md and
// messages/blocking-prerender-dynamic.md ("Wrap in or move into Suspense")

import Link from "next/link";
import { connection } from "next/server";
import { listRecentRuns, RUN_STATUS_LABELS } from "@/lib/research-runs";

export async function RecentRuns() {
  // Prerendering stops here, so the query only ever runs for a real request.
  // Without it, the build starts the query, Next.js cuts it off when the
  // prerender finishes, and the catch below mistakes that for an outage.
  // Doc: node_modules/next/dist/docs/app/api-reference/functions/connection.md
  await connection();

  // If the database is down, say so here instead of failing the whole page:
  // the form above still works without it.
  let runs;
  try {
    runs = await listRecentRuns();
  } catch (error) {
    console.error("Could not load recent runs from Postgres:", error);
    return <p className="text-sm text-zinc-500">Recent research is unavailable right now.</p>;
  }

  if (runs.length === 0) {
    return <p className="text-sm text-zinc-500">No research yet.</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded border border-zinc-200">
      {runs.map((run) => (
        <li key={run.runId}>
          <Link href={`/runs/${run.runId}`} className="flex justify-between px-4 py-3 hover:bg-zinc-50">
            <span className="font-medium">{run.companyName}</span>
            <span className="text-sm text-zinc-500">
              {RUN_STATUS_LABELS[run.status]} · {formatDate(run.createdAt)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// e.g. "Dec 12". UTC so the server always renders the same text.
function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}
