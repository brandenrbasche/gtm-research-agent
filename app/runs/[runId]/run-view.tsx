"use client";

// Follows one run's progress stream and shows each step's status.
//
// Reconnecting: we count the step events received. If the connection ends
// before the "run-ended" line arrives (network drop, function time limit,
// a deploy), we ask again starting from that count, so nothing is missed or
// shown twice. A page refresh or redirect simply starts again from 0 and
// replays the whole run from the durable stream.

import { useEffect, useState } from "react";
import { readJsonLines } from "@/lib/read-json-lines";
import type {
  ModelCallInfo,
  ProvisionedApp,
  Source,
  StepEvent,
  StreamLine,
} from "@/lib/progress-events";
import type { Pyramid } from "@/lib/pyramid";
import type { UseCase } from "@/lib/use-cases";
import { PyramidView } from "./pyramid-view";
import { UseCaseList } from "./use-case-list";

const RECONNECT_DELAY_MS = 1000;

export function RunView({ runId }: { runId: string }) {
  const [events, setEvents] = useState<StepEvent[]>([]);
  const [runStatus, setRunStatus] = useState<string | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    const received: StepEvent[] = [];
    let ended = false;

    async function follow() {
      while (!ended && !abort.signal.aborted) {
        try {
          const response = await fetch(
            `/api/runs/${runId}/stream?startIndex=${received.length}`,
            { signal: abort.signal },
          );
          if (!response.ok || !response.body) {
            throw new Error(`stream request failed: ${response.status}`);
          }

          await readJsonLines<StreamLine>(response.body, (line) => {
            if (line.type === "step") {
              received.push(line);
              setEvents([...received]);
            } else {
              ended = true;
              setRunStatus(line.status);
            }
          });
        } catch (error) {
          if (abort.signal.aborted) return; // the page was closed; stop quietly
          console.warn("Lost the run stream, reconnecting", error);
        }
        if (!ended) {
          await new Promise((resolve) => setTimeout(resolve, RECONNECT_DELAY_MS));
        }
      }
    }

    follow();
    return () => abort.abort();
  }, [runId]);

  const steps = summarizeSteps(events);
  // The pick arrives on provisionApp's "started" event; look across all events
  // so it isn't lost when that step's "finished" event replaces the row.
  const pickedIndex =
    events.find((event) => event.pickedUseCaseIndex !== undefined)?.pickedUseCaseIndex ?? null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-zinc-500">
        Run <code>{runId}</code> · {runStatus ?? "running"}
      </p>
      <ul className="flex flex-col gap-2">
        {steps.map((step) => (
          <li key={step.name} className="rounded border border-zinc-200 px-4 py-3">
            <div className="flex justify-between">
              <span className="font-medium">{step.name}</span>
              <span className="text-sm text-zinc-600">
                {step.status === "finished"
                  ? `finished in ${step.ms} ms`
                  : runStatus
                    ? "did not finish" // the run ended while this step was still going
                    : "running…"}
                {step.attempts > 1 && ` · attempt ${step.attempts}`}
              </span>
            </div>
            {step.modelCall && <ModelCallLine call={step.modelCall} />}
            {step.sources && <SourceList sources={step.sources} />}
            {step.pyramid && <PyramidView pyramid={step.pyramid} />}
            {step.useCases && (
              <UseCaseList
                runId={runId}
                useCases={step.useCases}
                pickedIndex={pickedIndex}
                runEnded={runStatus !== null}
              />
            )}
            {step.app && <AppLink app={step.app} />}
          </li>
        ))}
      </ul>
      {steps.length === 0 && !runStatus && (
        <p className="text-sm text-zinc-500">Waiting for the first step…</p>
      )}
    </div>
  );
}

// Which model answered, who served it and what it cost, as AI Gateway reported.
// If the gateway fell back, it names the models that failed first.
function ModelCallLine({ call }: { call: ModelCallInfo }) {
  return (
    <p className="mt-1 text-xs text-zinc-500">
      {call.model} via {call.provider} · ${call.cost.toFixed(4)}
      {call.failedModels.length > 0 && (
        <span className="text-amber-700"> · fell back from {call.failedModels.join(", ")}</span>
      )}
    </p>
  );
}

// The link to the demo app built for the picked use case.
function AppLink({ app }: { app: ProvisionedApp }) {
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
function SourceList({ sources }: { sources: Source[] }) {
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

type StepRow = {
  name: string;
  status: string;
  ms?: number;
  attempts: number;
  sources?: Source[];
  pyramid?: Pyramid;
  useCases?: UseCase[];
  app?: ProvisionedApp;
  modelCall?: ModelCallInfo;
};

// Turns the raw list of events into one row per step, in the order the steps
// first started. A step that started more than once was retried.
function summarizeSteps(events: StepEvent[]) {
  const rows = new Map<string, StepRow>();

  for (const event of events) {
    const row = rows.get(event.step) ?? { name: event.step, status: "", attempts: 0 };
    if (event.status === "started") row.attempts += 1;
    row.status = event.status;
    row.ms = event.ms;
    row.sources = event.sources;
    row.pyramid = event.pyramid;
    row.useCases = event.useCases;
    row.app = event.app;
    row.modelCall = event.modelCall;
    rows.set(event.step, row);
  }

  return [...rows.values()];
}
