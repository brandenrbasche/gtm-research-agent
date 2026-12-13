// The top of the run page: the company, the run's status, and the four
// stages with where the run is now. `action` goes on the right of the title
// (the Cancel button while a run can still be cancelled).

import { CheckIcon, XIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusDot } from "@/components/ui/status-dot";
import { runStatus, STAGES, stageStates, type RunState, type StageState } from "./run-state";

export function RunHeader({ state, action }: { state: RunState; action?: React.ReactNode }) {
  const status = runStatus(state);
  const states = stageStates(state);

  return (
    <header className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          {state.companyName ? (
            <h1 className="animate-enter text-display font-semibold">{state.companyName}</h1>
          ) : (
            <Skeleton className="h-8 w-48" />
          )}
          {/* Keyed by the label, so each new status animates in. */}
          <p key={status.label} className="flex animate-enter items-center gap-2 text-ink-soft">
            <StatusDot tone={status.tone} />
            {status.label}
          </p>
        </div>
        {action}
      </div>

      <ol className="flex items-center gap-3" aria-label="Stages">
        {STAGES.map((stage, index) => (
          <li key={stage.key} className="flex flex-1 items-center gap-3 last:flex-none">
            <span className="flex shrink-0 items-center gap-2">
              <StageMarker state={states[index]} />
              <span className={states[index] === "upcoming" ? "text-ink-faint" : "text-ink"}>{stage.label}</span>
            </span>
            {index < STAGES.length - 1 && (
              // The line to the next stage fills in once this stage is done.
              <span aria-hidden className="h-px flex-1 bg-line">
                <span
                  className={`block h-full bg-ink-faint transition-[width] duration-500 ease-out ${
                    states[index] === "done" ? "w-full" : "w-0"
                  }`}
                />
              </span>
            )}
          </li>
        ))}
      </ol>
    </header>
  );
}

// Keyed by state, so a stage that changes state pops in its new marker.
function StageMarker({ state }: { state: StageState }) {
  const ring = "flex size-4 shrink-0 animate-pop items-center justify-center rounded-full";
  switch (state) {
    case "done":
      return (
        <span key={state} className={`${ring} bg-good/15 text-good`} aria-label="Done">
          <CheckIcon className="size-2.5" />
        </span>
      );
    case "problem":
      return (
        <span key={state} className={`${ring} bg-bad/15 text-bad`} aria-label="Stopped">
          <XIcon className="size-2.5" />
        </span>
      );
    case "current":
    case "waiting":
      return (
        <span key={state} className={`${ring} border ${state === "current" ? "border-accent" : "border-warn"}`}>
          <span className={`size-1.5 animate-pulse rounded-full ${state === "current" ? "bg-accent" : "bg-warn"}`} />
        </span>
      );
    case "upcoming":
      return <span key={state} className={`${ring} border border-line`} />;
  }
}
