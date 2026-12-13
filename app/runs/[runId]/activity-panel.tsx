// The right-hand panel: every step of the run with how long it took, which
// model answered, which provider served it and what it cost, plus retries
// and model fallbacks when they happen. The rep's view is the main column;
// this is the view for whoever runs the system.

import { CheckIcon, XIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StatusDot } from "@/components/ui/status-dot";
import { averageSearchScore, WEAK_SEARCH_SCORE } from "@/lib/search-quality";
import { formatCost, formatMs, STEP_LABELS, type ActivityRow, type RunState } from "./run-state";

export function ActivityPanel({ runId, state, live }: { runId: string; state: RunState; live: boolean }) {
  const totalCost = state.activity.reduce((sum, row) => sum + (row.modelCall?.cost ?? 0), 0);
  const waitingForPick = state.outcome === null && state.stage === "choose";
  const searchScore = state.sources ? averageSearchScore(state.sources) : null;

  return (
    <aside className="flex flex-col border-t border-line bg-surface lg:sticky lg:top-0 lg:h-dvh lg:w-80 lg:shrink-0 lg:self-start lg:border-t-0 lg:border-l">
      <h2 className="flex h-12 shrink-0 items-center px-4 font-medium">Activity</h2>

      <ol className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 pb-4">
        {state.activity.map((row) => (
          <Step key={row.step} row={row} searchScore={row.step === "searchWeb" ? searchScore : null} />
        ))}
        {waitingForPick && (
          <li className="flex animate-enter gap-3 px-2 py-2">
            <span className="flex h-5 w-3.5 items-center justify-center">
              <StatusDot tone="warn" />
            </span>
            <span className="flex flex-col">
              <span>Paused for your pick</span>
              <span className="text-caption text-ink-faint">Using no compute while it waits</span>
            </span>
          </li>
        )}
        {state.activity.length === 0 &&
          (live ? (
            <li className="flex items-center gap-3 px-2 py-2">
              <Skeleton className="size-3.5" />
              <Skeleton className="h-4 w-28" />
            </li>
          ) : (
            <li className="px-2 py-2 text-ink-faint">No activity was recorded for this run.</li>
          ))}
      </ol>

      <dl className="flex shrink-0 flex-col gap-2 border-t border-line px-4 py-3">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-faint">Model cost</dt>
          <dd className="tabular-nums">{totalCost > 0 ? formatCost(totalCost) : "–"}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-faint">Run</dt>
          <dd className="truncate font-mono text-caption leading-5 text-ink-soft" title={runId}>
            {runId}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

// searchScore: the web search's average match score, shown on its row.
function Step({ row, searchScore }: { row: ActivityRow; searchScore: number | null }) {
  const call = row.modelCall;

  return (
    <li className="flex animate-enter gap-3 rounded-control px-2 py-2">
      <span className="flex h-5 w-3.5 items-center justify-center">
        {row.status === "running" && <span className="text-accent"><Spinner /></span>}
        {row.status === "finished" && <CheckIcon key="done" className="size-3.5 animate-pop text-good" />}
        {row.status === "stopped" && <XIcon key="stopped" className="size-3.5 animate-pop text-bad" />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-2">
          <span className={row.status === "finished" ? "text-ink" : "text-ink-soft"}>
            {STEP_LABELS[row.step] ?? row.step}
          </span>
          <span className="shrink-0 text-caption text-ink-faint tabular-nums">
            {row.status === "finished" && row.ms !== undefined && formatMs(row.ms)}
          </span>
        </div>
        {row.status === "running" && row.note && <span className="text-caption text-ink-faint">{row.note}</span>}
        {searchScore !== null && (
          <span className={`text-caption ${searchScore < WEAK_SEARCH_SCORE ? "text-warn" : "text-ink-faint"}`}>
            Match score {searchScore.toFixed(2)}
          </span>
        )}
        {call && (
          <>
            <span className="truncate text-caption text-ink-faint" title={call.model}>
              {call.model}
            </span>
            <span className="text-caption text-ink-faint">
              via {call.provider} · {formatCost(call.cost)}
            </span>
          </>
        )}
        {call && call.failedModels.length > 0 && (
          <span className="text-caption text-warn">Fell back from {call.failedModels.join(", ")}</span>
        )}
        {row.attempt > 1 && <span className="text-caption text-warn">Attempt {row.attempt}</span>}
      </div>
    </li>
  );
}
