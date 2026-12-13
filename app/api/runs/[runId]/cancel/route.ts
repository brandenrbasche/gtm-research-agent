// POST /api/runs/:runId/cancel
//
// Stops a run before its build starts: while it researches, or while it waits
// for the rep's pick. A saved run is marked "cancelled", so the sidebar shows it.
//
// Decision: no cancelling once the build has started. Cancelling stops the
// workflow where it is, so the `finally` in provision-app.ts that stops the
// sandbox would never run, and the coding agent would keep spending until the
// sandbox times out. Rejected: cancelling at any time, which needs every build
// step to listen for an abort signal (more code for a 2–3 minute build).
// Doc: node_modules/workflow/docs/api-reference/workflow-api/get-run.mdx ("Cancel a run")
//
// No auth in this demo, as with the pick route.

import { getHookByToken, getRun } from "workflow/api";
import { HookNotFoundError } from "workflow/errors";
import { getResearchRun, markRunCancelled } from "@/lib/research-runs";
import { pickToken } from "@/workflows/pick-hook";

export async function POST(_request: Request, ctx: RouteContext<"/api/runs/[runId]/cancel">) {
  const { runId } = await ctx.params;
  const run = getRun(runId);

  if (!(await run.exists)) {
    return Response.json({ error: "run not found" }, { status: 404 });
  }
  const status = await run.status;
  if (status !== "pending" && status !== "running") {
    return Response.json({ error: "This run has already ended." }, { status: 409 });
  }
  if (await buildStarted(runId)) {
    return Response.json({ error: "The build has started, so this run can't be cancelled." }, { status: 409 });
  }

  await run.cancel({ cancelReason: "Cancelled by the rep" });
  // Cancelling doesn't close the run's progress stream (checked locally), and
  // the workflow's own `finally` that closes it won't run now. Close it here,
  // so every open page gets the "run-ended" line and shows "Cancelled".
  // Doc: node_modules/workflow/docs/foundations/streaming.mdx ("Writing to another run's stream")
  await run.getWritable().close();
  await markRunCancelled(runId);
  return Response.json({ ok: true });
}

// The research is saved just before the run waits for the pick, and the pick
// closes the hook. So: saved, and no hook waiting = the rep has picked.
// Before the research is saved there's nothing to build yet.
async function buildStarted(runId: string) {
  try {
    await getHookByToken(pickToken(runId));
    return false; // still waiting for the pick
  } catch (error) {
    if (!HookNotFoundError.is(error)) throw error;
  }
  return (await getResearchRun(runId)) !== null;
}
