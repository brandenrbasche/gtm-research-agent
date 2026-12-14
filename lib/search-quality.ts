// Whether a search came back weak: pages that don't match the name well,
// usually an obscure or misspelled company, or a different one with a similar
// name. Shared by the server and the browser, so no server-only imports.

import type { Source } from "./progress-events";

// Decision: warn when the average Tavily score (0 to 1) is below 0.5. In the
// eval (evals/results.md), real companies averaged 0.67-0.72, a made-up name
// close to a real one 0.39, and gibberish 0.24. With so few data points it's a
// warning, not a block, so a small real company still gets researched.
// Rejected: blocking the run; checking whether pages mention the name (more code).
export const WEAK_SEARCH_SCORE = 0.5;

// The average score, or null for runs saved before scores were kept.
export function averageSearchScore(sources: Source[]): number | null {
  const scores = sources.map((source) => source.score).filter((score) => score !== undefined);
  if (sources.length > 0 && scores.length === 0) return null;
  if (scores.length === 0) return 0; // nothing found at all
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}
