// Stages 3 and 4, Build and Ready: the four build steps as a checklist that
// fills in as the coding agent works, then the link to the app.

import { buttonStyles } from "@/components/ui/button";
import { ArrowUpRightIcon, CheckIcon, XIcon } from "@/components/ui/icons";
import { SectionTitle } from "@/components/ui/section-title";
import { Spinner } from "@/components/ui/spinner";
import type { ProvisionedApp } from "@/lib/progress-events";
import { BUILD_STEPS, formatMs, STEP_LABELS, type ActivityRow, type RunState } from "./run-state";

export function BuildSection({ state }: { state: RunState }) {
  if (state.pickedIndex === null || !state.useCases) return null;
  const picked = state.useCases[state.pickedIndex];

  return (
    <section id="stage-build" className="flex scroll-mt-8 animate-enter flex-col gap-3">
      <SectionTitle title="Build" detail={picked.title} />
      <ol className="flex flex-col divide-y divide-line rounded-panel border border-line bg-surface">
        {BUILD_STEPS.map((step) => (
          <BuildStep
            key={step}
            label={STEP_LABELS[step]}
            row={state.activity.find((row) => row.step === step)}
            appLive={state.app?.mode === "retool"}
          />
        ))}
      </ol>
      {state.app && <AppResult app={state.app} />}
    </section>
  );
}

// One build step: not started yet (no row), running, finished or stopped.
// A live app means every step finished, even for runs saved before step
// timings were recorded, which have no rows.
function BuildStep({ label, row, appLive }: { label: string; row?: ActivityRow; appLive: boolean }) {
  const finished = row?.status === "finished" || (appLive && !row);

  return (
    <li className="flex h-10 items-center gap-3 px-4">
      <span className="flex size-4 items-center justify-center">
        {!row && !finished && <span className="size-2 rounded-full border border-line-strong" />}
        {row?.status === "running" && <span className="text-accent"><Spinner /></span>}
        {finished && <CheckIcon className="size-3.5 animate-pop text-good" />}
        {row?.status === "stopped" && <XIcon className="size-3.5 animate-pop text-bad" />}
      </span>
      <span className={`flex-1 ${row || finished ? "text-ink" : "text-ink-faint"}`}>{label}</span>
      <span className="text-caption text-ink-faint tabular-nums">
        {row?.status === "running" && row.note}
        {row?.status === "finished" && row.ms !== undefined && formatMs(row.ms)}
        {row?.status === "stopped" && "Stopped"}
      </span>
    </li>
  );
}

// The payoff: the live Retool app, or, if the build failed, why, with the
// placeholder link so it's never mistaken for the real thing.
function AppResult({ app }: { app: ProvisionedApp }) {
  if (app.mode === "mock") {
    return (
      <div id="stage-ready" className="flex scroll-mt-8 animate-enter flex-col gap-1 rounded-panel border border-bad/40 bg-bad/10 p-4">
        <p className="font-medium">The Retool build failed</p>
        <p className="text-ink-soft">
          {app.fallbackReason ?? "Unknown error"}. This placeholder link stands in for the app:{" "}
          <a href={app.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            {app.url}
          </a>
        </p>
      </div>
    );
  }

  return (
    <div
      id="stage-ready"
      className="flex scroll-mt-8 animate-enter items-center gap-4 rounded-panel border border-good/40 bg-good/10 p-4"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium">Your Retool app is live</p>
        <p className="truncate text-caption text-ink-soft">{app.url}</p>
      </div>
      <a href={app.url} target="_blank" rel="noreferrer" className={buttonStyles("primary")}>
        Open in Retool
        <ArrowUpRightIcon className="size-3.5" />
      </a>
    </div>
  );
}
