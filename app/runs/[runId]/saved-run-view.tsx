// A finished run, drawn from its saved row in Postgres instead of the live
// stream. Rendered on the server: no stream, no reconnect loop.
//
// Decision: show the results only (sources, pyramid, use cases, app).
// Rejected: also saving each step's timing, model and cost so this page looks
// exactly like the live one. That's more columns for detail a rep rarely
// needs once a run is over.

import { RUN_STATUS_LABELS, type SavedRun } from "@/lib/research-runs";
import { PyramidView } from "./pyramid-view";
import { AppLink, SourceList } from "./run-parts";
import { UseCaseList } from "./use-case-list";

export function SavedRunView({ run }: { run: SavedRun }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-zinc-500">
        {run.companyName} · Run <code>{run.runId}</code> · {RUN_STATUS_LABELS[run.status]}
      </p>
      <Section title="Web sources">
        <SourceList sources={run.sources} />
      </Section>
      <Section title="Value Pyramid">
        <PyramidView pyramid={run.pyramid} />
      </Section>
      <Section title="Use cases">
        {/* runEnded locks the cards, so this list is read-only. */}
        <UseCaseList
          runId={run.runId}
          useCases={run.useCases}
          pickedIndex={run.pickedIndex}
          runEnded
        />
      </Section>
      {run.app && (
        <Section title="Demo app">
          <AppLink app={run.app} />
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded border border-zinc-200 px-4 py-3">
      <h2 className="font-medium">{title}</h2>
      {children}
    </section>
  );
}
