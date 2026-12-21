// Stage 3, Build: the four build steps as a checklist that fills in as the
// coding agent works. The finished app shows at the top, in app-result.tsx.

import { CheckIcon, XIcon } from "@/components/ui/icons";
import { SectionTitle } from "@/components/ui/section-title";
import { Spinner } from "@/components/ui/spinner";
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
    </section>
  );
}

// One build step: not started (no row), running, finished or stopped. A live
// app means every step finished, even for older runs saved without step rows.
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
