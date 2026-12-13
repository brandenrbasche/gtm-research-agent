// Whether a company's web search came back weak: pages that don't match the
// name well, usually because the company is obscure, misspelled or about a
// different company with a similar name. The run page warns when it does.
// Shared by the server and the browser, so no server-only imports here.

import type { Source } from "./progress-events";

// Decision: warn when the average of Tavily's scores (0 to 1) is below 0.5.
// In our eval (evals/results.md), real companies averaged 0.67 to 0.72, a
// made-up name close to a real one 0.39, and gibberish 0.24. 0.5 sits in the
// gap. Seven data points: it's a warning, not a block, so a small real
// company that scores low still gets researched.
// Rejected: blocking the run (wrong for small real companies); also checking
// whether pages mention the name (a stretch goal, more code).
export const WEAK_SEARCH_SCORE = 0.5;

// The average score, or null for runs saved before scores were kept.
export function averageSearchScore(sources: Source[]): number | null {
  const scores = sources.map((source) => source.score).filter((score) => score !== undefined);
  if (sources.length > 0 && scores.length === 0) return null;
  if (scores.length === 0) return 0; // nothing found at all
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}
