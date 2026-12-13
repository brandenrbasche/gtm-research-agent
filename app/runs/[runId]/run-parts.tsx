// Small display pieces shared by the live run view and the saved run view.
// No "use client": they have no state, so they render on the server or in
// the browser, whichever view uses them.

import type { ProvisionedApp, Source } from "@/lib/progress-events";

// The link to the demo app built for the picked use case.
export function AppLink({ app }: { app: ProvisionedApp }) {
  return (
    <p className="mt-2 text-sm">
      <a href={app.url} target="_blank" rel="noreferrer" className="font-medium underline">
        Open demo app
      </a>
      {app.mode === "mock" && (
        <span className="ml-2 text-xs text-zinc-500">(mock link; real provisioning comes later)</span>
      )}
    </p>
  );
}

// The web sources searchWeb found, as links with the site name beside each.
export function SourceList({ sources }: { sources: Source[] }) {
  if (sources.length === 0) {
    return <p className="mt-2 text-sm text-zinc-500">No sources found.</p>;
  }
  return (
    <ul className="mt-3 flex flex-col gap-1 text-sm">
      {sources.map((source) => (
        <li key={source.url}>
          <a href={source.url} target="_blank" rel="noreferrer" className="underline">
            {source.title}
          </a>{" "}
          <span className="text-zinc-500">{new URL(source.url).hostname}</span>
        </li>
      ))}
    </ul>
  );
}
