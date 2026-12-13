// The pause for the rep's pick, shared by the workflow (which waits) and the
// pick route (which resumes it), so the token can't drift between the two.
// Reference: node_modules/workflow/docs/foundations/hooks.mdx

// What the pick route sends to the waiting run.
export type UseCasePick = {
  useCaseIndex: number; // 0 to 3, the position of the chosen use case
};

// Decision: the token is built from the run ID, so the pick route can rebuild
// it from the URL alone. Rejected: a random token sent to the page on the
// stream, which is harder to guess but needs one more event and more code.
// Either way a token is not authentication; this demo has no auth.
export function pickToken(runId: string) {
  return `pick:${runId}`;
}

// Decision: wait up to 7 days for a pick, then end the run.
// Rejected: waiting forever, which is simpler but leaves runs open for good.
// A paused run uses no compute while it waits.
export const PICK_TIMEOUT = "7d";
