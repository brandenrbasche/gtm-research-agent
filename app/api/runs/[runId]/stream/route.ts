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
import { RunExpiredError, WorkflowWorldError } from "workflow/errors";
import type { RunEndedEvent, StepEvent } from "@/lib/progress-events";

// On Vercel, a badly formed run ID (say, a mistyped URL) makes run storage
// answer 400, and `run.exists` throws instead of returning false. Locally it
// returns false. Both cases mean "no such run", so both become a 404.
//
// Decision: only a 400 from storage counts as "not found".
// Rejected: catching every storage error, which would hide real outages or
// rate limits behind a 404; and checking the ID's format ourselves, which
// would copy a format the SDK doesn't publish.
async function runExists(run: ReturnType<typeof getRun>) {
  try {
    return await run.exists;
  } catch (error) {
    if (WorkflowWorldError.is(error) && error.status === 400) return false;
    throw error;
  }
}

// Workflow deletes a finished run's data after a while (1 day on Hobby), but
// keeps its status, so `run.exists` stays true and the stream would only fail
// partway through. `run.returnValue` throws RunExpiredError in that case, so
// check it up front and answer 410 before streaming anything.
// Only for finished runs: on a run still going, returnValue would wait for it.
// Doc: node_modules/workflow/docs/api-reference/workflow-errors/run-expired-error.mdx
async function dataExpired(run: ReturnType<typeof getRun>) {
  const status = await run.status;
  if (status === "pending" || status === "running") return false;
  try {
    await run.returnValue;
    return false;
  } catch (error) {
    return RunExpiredError.is(error); // a failed run also throws here; that's not expiry
  }
}

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/runs/[runId]/stream">,
) {
  const { runId } = await ctx.params;
  const startIndex = Number(new URL(request.url).searchParams.get("startIndex") ?? 0);

  const run = getRun(runId);
  if (!(await runExists(run))) {
    return Response.json({ error: "run not found" }, { status: 404 });
  }
  if (await dataExpired(run)) {
    return Response.json({ error: "run data has expired" }, { status: 410 });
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
