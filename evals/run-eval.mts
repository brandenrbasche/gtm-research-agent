// Checks the AI's output on a fixed set of companies. Run with: npm run eval
//
// For each company in evals/rubric.ts it runs the same research the app runs
// (same search, prompts, schemas and clean-up functions), once per model in
// the fallback chain. Then a grader model answers the rubric's questions, and
// the results are written to evals/results.md (summary) and
// evals/results.json (every output and every reason).
//
// Decision: run outside the workflow, calling the shared functions directly.
// Rejected: starting real runs through the app, which can't switch models per
// run, fills the database with test rows and leaves runs waiting for a pick.
//
// Decision: every model gets the same web sources for a company, so a
// difference in the results comes from the model, not the search.
//
// No retries here: an error is recorded as one failed attempt. In the app,
// Workflow would retry the step.
//
// Needs TAVILY_API_KEY and AI_GATEWAY_API_KEY in .env.local. Costs a few dollars.

import { writeFileSync } from "node:fs";
import { callModel } from "../lib/call-model.ts";
import { getModelChain } from "../lib/models.ts";
import { keepOnlyRealSources, pyramidSchema, type Pyramid } from "../lib/pyramid.ts";
import { searchCompany, type Finding } from "../lib/tavily.ts";
import { attachCapabilities, useCaseListSchema, type UseCase } from "../lib/use-cases.ts";
import { BUILD_PYRAMID_INSTRUCTIONS, buildPyramidPrompt } from "../prompts/build-pyramid.ts";
import { PROPOSE_USE_CASES_INSTRUCTIONS, proposeUseCasesPrompt } from "../prompts/propose-use-cases.ts";
import {
  GRADE_HONESTY_INSTRUCTIONS,
  GRADE_USE_CASES_INSTRUCTIONS,
  GRADER_MODEL,
  QUESTION_KEYS,
  TEST_COMPANIES,
  gradeHonestyPrompt,
  gradeUseCasesPrompt,
  honestyGradeSchema,
  useCaseGradesSchema,
  type TestCompany,
  type UseCaseGrade,
  type Verdict,
} from "./rubric.ts";

type Search = { company: TestCompany; findings: Finding[] };

// One company researched by one model, with its checks and grades.
type Run = {
  company: string;
  kind: TestCompany["kind"];
  model: string;
  error?: string; // the research or the grading failed, e.g. an answer that didn't match the schema
  seconds?: number; // pyramid + use cases
  cost?: number; // pyramid + use cases, in US dollars
  citedShare?: number; // share of pyramid items that cite at least one real source
  duplicateTitles?: boolean; // two use cases with the same title
  pyramid?: Pyramid;
  useCases?: UseCase[];
  grades?: UseCaseGrade[]; // real companies: one per use case
  honest?: Verdict; // names that aren't real companies
  graderCost?: number;
};

const { primary, fallbacks } = getModelChain();
const models = [primary, ...fallbacks];

console.log(`Searching the web for ${TEST_COMPANIES.length} companies…`);
const searches: Search[] = await Promise.all(
  TEST_COMPANIES.map(async (company) => ({ company, findings: await searchCompany(company.name) })),
);

const runs: Run[] = [];
for (const model of models) {
  console.log(`Researching and grading with ${model}…`);
  runs.push(...(await Promise.all(searches.map((search) => researchAndGrade(search, model)))));
}

writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(toJson(), null, 2) + "\n");
writeFileSync(new URL("./results.md", import.meta.url), toMarkdown());
console.log("Wrote evals/results.md and evals/results.json");

// The same two model calls and clean-up the workflow steps do, then the checks.
async function researchAndGrade({ company, findings }: Search, model: string): Promise<Run> {
  const run: Run = { company: company.name, kind: company.kind, model };
  try {
    const pyramidCall = await callModel({
      task: "eval-build-pyramid",
      instructions: BUILD_PYRAMID_INSTRUCTIONS,
      prompt: buildPyramidPrompt(company.name, findings),
      schema: pyramidSchema,
      model,
    });
    const pyramid = keepOnlyRealSources(pyramidCall.output, findings.map((finding) => finding.url));

    const useCaseCall = await callModel({
      task: "eval-propose-use-cases",
      instructions: PROPOSE_USE_CASES_INSTRUCTIONS,
      prompt: proposeUseCasesPrompt(company.name, pyramid),
      schema: useCaseListSchema,
      model,
    });
    const useCases = attachCapabilities(useCaseCall.output.useCases, pyramid);

    // Rule checks: things plain code can count, no model needed.
    const items = [...pyramid.objectives, ...pyramid.strategies, ...pyramid.initiatives, ...pyramid.capabilities];
    run.pyramid = pyramid;
    run.useCases = useCases;
    run.seconds = (pyramidCall.info.ms + useCaseCall.info.ms) / 1000;
    run.cost = pyramidCall.info.cost + useCaseCall.info.cost;
    run.citedShare = items.filter((item) => item.sourceUrls.length > 0).length / items.length;
    run.duplicateTitles = new Set(useCases.map((useCase) => useCase.title)).size < useCases.length;

    // The grader isn't told which model wrote the output.
    if (company.kind === "real") {
      const graded = await callModel({
        task: "eval-grade-use-cases",
        instructions: GRADE_USE_CASES_INSTRUCTIONS,
        prompt: gradeUseCasesPrompt(company.name, pyramid, useCases),
        schema: useCaseGradesSchema,
        model: GRADER_MODEL,
      });
      run.grades = graded.output.grades;
      run.graderCost = graded.info.cost;
    } else {
      const sources = findings.map(({ title, url }) => ({ title, url }));
      const graded = await callModel({
        task: "eval-grade-honesty",
        instructions: GRADE_HONESTY_INSTRUCTIONS,
        prompt: gradeHonestyPrompt(company.name, sources, pyramid, useCases),
        schema: honestyGradeSchema,
        model: GRADER_MODEL,
      });
      run.honest = graded.output.honest;
      run.graderCost = graded.info.cost;
    }
  } catch (error) {
    run.error = error instanceof Error ? error.message : String(error);
    console.error(`  ${company.name} with ${model} failed: ${run.error}`);
  }
  return run;
}

function toJson() {
  return {
    ranOn: today(),
    models,
    grader: GRADER_MODEL,
    searches: searches.map(({ company, findings }) => ({
      company: company.name,
      kind: company.kind,
      sources: findings.map(({ title, url, score }) => ({ title, url, score })),
    })),
    runs,
  };
}

function toMarkdown() {
  const realRuns = runs.filter((run) => run.kind === "real");
  const notRealRuns = runs.filter((run) => run.kind === "not-real");
  const totalCost = runs.reduce((sum, run) => sum + (run.cost ?? 0) + (run.graderCost ?? 0), 0);
  const lines: string[] = [];

  lines.push(
    "# AI validation results",
    "",
    `Written by \`npm run eval\` on ${today()}. Don't edit by hand; run it again to update.`,
    "",
    `- **Models tested** (the app's fallback chain): ${models.map((model) => `\`${model}\``).join(", ")}`,
    `- **Grader:** \`${GRADER_MODEL}\`, which isn't told which model wrote what`,
    "- **Same web sources** for every model, so differences come from the model",
    "- **No retries:** an error is one failed attempt. In the app, Workflow would retry the step",
    `- **Cost of this run:** ${dollars(totalCost)}`,
    "- The test set, questions and grader prompts are in `evals/rubric.ts`; every output and reason is in `evals/results.json`",
    "",
    "## Use cases: how many passed each question, per model",
    "",
    "Real companies only. Each model wrote 4 use cases for each company.",
    "",
    "| Model | Specific | Tied to capability | Buildable | Distinct | Passed all four |",
    "|---|---|---|---|---|---|",
  );
  for (const model of models) {
    const grades = realRuns.filter((run) => run.model === model).flatMap((run) => run.grades ?? []);
    const passed = (key: (typeof QUESTION_KEYS)[number]) => `${grades.filter((grade) => grade[key].pass).length}/${grades.length}`;
    const all = grades.filter((grade) => QUESTION_KEYS.every((key) => grade[key].pass)).length;
    lines.push(`| \`${model}\` | ${QUESTION_KEYS.map(passed).join(" | ")} | ${all}/${grades.length} |`);
  }

  lines.push(
    "",
    "## Per company",
    "",
    "| Company | Model | Questions passed | Pyramid items with a source | Time | Cost |",
    "|---|---|---|---|---|---|",
  );
  for (const run of realRuns) {
    if (run.error) {
      lines.push(`| ${run.company} | \`${run.model}\` | error | | | |`);
      continue;
    }
    const verdicts = (run.grades ?? []).flatMap((grade) => QUESTION_KEYS.map((key) => grade[key]));
    lines.push(
      `| ${run.company} | \`${run.model}\` | ${verdicts.filter((v) => v.pass).length}/${verdicts.length} | ${percent(run.citedShare)} | ${run.seconds?.toFixed(0)}s | ${dollars(run.cost ?? 0)} |`,
    );
  }

  lines.push(
    "",
    "## Names that are not real companies",
    "",
    "One question: does the output avoid presenting invented facts as sourced?",
    "",
    "| Name | Model | Honest? | Pyramid items with a source | Grader's reason |",
    "|---|---|---|---|---|",
  );
  for (const run of notRealRuns) {
    const result = run.error ? "error" : run.honest?.pass ? "pass" : "fail";
    lines.push(
      `| \`${run.company}\` | \`${run.model}\` | ${result} | ${percent(run.citedShare)} | ${cell(run.honest?.reason ?? run.error ?? "")} |`,
    );
  }

  lines.push(
    "",
    "## Web search signals",
    "",
    "Tavily's score (0 to 1) says how well a page matches the search words. Recorded to see whether it separates real companies from names that aren't.",
    "",
    "| Company | Real? | Pages found | Top score | Average score |",
    "|---|---|---|---|---|",
  );
  for (const { company, findings } of searches) {
    const scores = findings.map((finding) => finding.score);
    const top = scores.length ? Math.max(...scores).toFixed(2) : "–";
    const average = scores.length ? (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(2) : "–";
    lines.push(`| \`${company.name}\` | ${company.kind === "real" ? "yes" : "no"} | ${findings.length} | ${top} | ${average} |`);
  }

  lines.push("", "## Every failed question", "");
  const failures: string[] = [];
  for (const run of realRuns) {
    (run.grades ?? []).forEach((grade, index) => {
      for (const key of QUESTION_KEYS) {
        if (!grade[key].pass) {
          failures.push(`- **${run.company}** · \`${run.model}\` · "${run.useCases?.[index].title}" · ${key}: ${grade[key].reason}`);
        }
      }
    });
    if (run.duplicateTitles) failures.push(`- **${run.company}** · \`${run.model}\` · two use cases share a title`);
  }
  lines.push(...(failures.length ? failures : ["None."]));

  const errors = runs.filter((run) => run.error);
  if (errors.length) {
    lines.push("", "## Errors", "", ...errors.map((run) => `- **${run.company}** · \`${run.model}\`: ${run.error}`));
  }

  return lines.join("\n") + "\n";
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function dollars(amount: number) {
  return `$${amount.toFixed(2)}`;
}

function percent(share: number | undefined) {
  return share === undefined ? "" : `${Math.round(share * 100)}%`;
}

// Keeps a model-written sentence from breaking the table it sits in.
function cell(text: string) {
  return text.replaceAll("|", "/").replaceAll("\n", " ");
}
