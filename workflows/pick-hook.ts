// The pause for the rep's pick. Shared by the workflow (which waits) and the
// pick route (which resumes it), so both build the same token.
// Doc: node_modules/workflow/docs/foundations/hooks.mdx

// What the pick route sends to the waiting run.
export type UseCasePick = {
  useCaseIndex: number; // 0 to 3, the position of the chosen use case
};

// Decision: the token is built from the run ID, so the pick route can rebuild
// it from the URL. Rejected: a random token sent over the stream (harder to
// guess, more code). Either way a token isn't auth; this demo has none.
export function pickToken(runId: string) {
  return `pick:${runId}`;
}

// Decision: wait up to 7 days for a pick, then end the run. A paused run uses
// no compute. Rejected: waiting forever, which leaves runs open for good.
export const PICK_TIMEOUT = "7d";
