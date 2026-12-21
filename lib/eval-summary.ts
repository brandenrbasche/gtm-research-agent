// The one-line version of evals/results.md: how many use cases passed all four
// questions, per model.
//
// Decision: worked out from evals/results.json, which `npm run eval` writes, so
// the page always matches the last eval. Rejected: typing the numbers in, which
// go stale without anyone noticing.
//
// Import this from server code only. The results file is large, and a client
// component would send all of it to the browser.

import results from "@/evals/results.json";

export type EvalScore = { model: string; passed: number; total: number };

type EvalRun = { model: string; kind: string; grades?: Record<string, { pass: boolean }>[] };

export function evalSummary(): EvalScore[] {
  const runs = results.runs as EvalRun[];

  return results.models.map((model) => {
    const grades = runs.filter((run) => run.kind === "real" && run.model === model).flatMap((run) => run.grades ?? []);
    const passed = grades.filter((grade) => Object.values(grade).every((question) => question.pass)).length;
    return { model, passed, total: grades.length };
  });
}
