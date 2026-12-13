// GET /api/runs/:runId/stream?startIndex=N
//
// Sends the run's progress events as JSON, one per line, starting at event N.
// The browser passes the number of events it already has, so after a dropped
// connection, refresh or redirect it picks up exactly where it left off.
//
// Decision: one JSON object per line over a plain fetch.
// Rejected: the AI SDK chat stream (useChat), built for conversations, not a
// pipeline; and Server-Sent Events, whose automatic reconnects are harder to
// show and explain than our own small reconnect loop.

import { getRun } from "workflow/api";
import type { RunEndedEvent, StepEvent } from "@/lib/progress-events";

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/runs/[runId]/stream">,
) {
  const { runId } = await ctx.params;
  const startIndex = Number(new URL(request.url).searchParams.get("startIndex") ?? 0);

  const run = getRun(runId);
  if (!(await run.exists)) {
    return Response.json({ error: "run not found" }, { status: 404 });
  }

  // The stream gives back the same objects the steps wrote.
  // An HTTP response needs text, so turn each object into one line of JSON.
  const toJsonLines = new TransformStream<StepEvent, string>({
    transform(event, controller) {
      controller.enqueue(JSON.stringify(event) + "\n");
    },
    // Runs once the durable stream closes, in the run's last step.
    async flush(controller) {
      // The stream closes a moment before the run is marked finished, so wait
      // for the run to end before reading its status. returnValue throws if
      // the run failed; we only use it to wait, so ignore the error.
      await run.returnValue.catch(() => {});
      const ended: RunEndedEvent = { type: "run-ended", status: await run.status };
      controller.enqueue(JSON.stringify(ended) + "\n");
    },
  });

  const body = run
    .getReadable<StepEvent>({ startIndex })
    .pipeThrough(toJsonLines)
    .pipeThrough(new TextEncoderStream());

  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson" },
  });
}
