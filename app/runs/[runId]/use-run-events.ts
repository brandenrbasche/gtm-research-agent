"use client";

// Follows one run's progress stream and returns its events as they arrive.
//
// Reconnecting: we count the step events received. If the connection ends
// before the "run-ended" line arrives (network drop, function time limit,
// a deploy), we ask again starting from that count, so nothing is missed or
// shown twice. A page refresh simply starts again from 0 and replays the
// whole run from the durable stream.

import { useEffect, useState } from "react";
import type { StepEvent, StreamLine } from "@/lib/progress-events";
import { readJsonLines } from "@/lib/read-json-lines";

const RECONNECT_DELAY_MS = 1000;

// enabled: false for a run drawn from Postgres, which needs no stream.
export function useRunEvents(runId: string, enabled: boolean) {
  const [events, setEvents] = useState<StepEvent[]>([]);
  const [endStatus, setEndStatus] = useState<string | null>(null);
  const [missing, setMissing] = useState<"not-found" | "expired" | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const abort = new AbortController();
    const received: StepEvent[] = [];
    let ended = false;

    async function follow() {
      while (!ended && !abort.signal.aborted) {
        try {
          const response = await fetch(`/api/runs/${runId}/stream?startIndex=${received.length}`, {
            signal: abort.signal,
          });
          // 404: no such run. 410: the run's data has expired (and it wasn't saved).
          // Retrying can't change either answer, so stop and say so.
          if (response.status === 404 || response.status === 410) {
            ended = true;
            setMissing(response.status === 404 ? "not-found" : "expired");
            return;
          }
          if (!response.ok || !response.body) {
            throw new Error(`stream request failed: ${response.status}`);
          }

          await readJsonLines<StreamLine>(response.body, (line) => {
            if (line.type === "step") {
              received.push(line);
              setEvents([...received]);
            } else {
              ended = true;
              setEndStatus(line.status);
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
  }, [runId, enabled]);

  return { events, endStatus, missing };
}
