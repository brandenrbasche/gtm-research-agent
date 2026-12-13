// POST /api/runs/:runId/pick  { "useCaseIndex": 2 }
//
// Sends the rep's chosen use case to the paused run, which then resumes and
// builds the app. The first pick wins: after it, the run closes its hook, so a
// second click or tab gets a 409 "already picked".
//
// No auth in this demo. In production, check who the caller is before
// resuming: the token routes the pick to the right run but proves nothing.

import { resumeHook } from "workflow/api";
import { HookNotFoundError } from "workflow/errors";
import { pickToken, type UseCasePick } from "@/workflows/pick-hook";

export async function POST(request: Request, ctx: RouteContext<"/api/runs/[runId]/pick">) {
  const { runId } = await ctx.params;
  const body = await request.json();
  const useCaseIndex = Number(body.useCaseIndex);

  if (!Number.isInteger(useCaseIndex) || useCaseIndex < 0 || useCaseIndex > 3) {
    return Response.json({ error: "useCaseIndex must be 0, 1, 2 or 3" }, { status: 400 });
  }

  try {
    await resumeHook<UseCasePick>(pickToken(runId), { useCaseIndex });
  } catch (error) {
    // Thrown when no hook holds the token: the use cases aren't ready yet, a
    // pick was already made, or the run ended. Any other error is a real
    // failure and is passed on.
    if (HookNotFoundError.is(error)) {
      return Response.json(
        { error: "This run isn't waiting for a pick right now. It may already have one, or it has ended." },
        { status: 409 },
      );
    }
    throw error;
  }

  return Response.json({ ok: true });
}
