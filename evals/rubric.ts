// What "good" means for the AI's output: the fixed test set, the questions a
// grader model answers about each run, and the grader's prompts.
// The script that runs it all is evals/run-eval.mts (npm run eval).
// All company picks and wording here are original to this project.

import { z } from "zod";
import type { Source } from "../lib/progress-events";
import type { Pyramid } from "../lib/pyramid";
import type { UseCase } from "../lib/use-cases";

// Decision: a small fixed set, each company chosen to stress something
// different. Rejected: a large or random set, which costs more per run and
// makes two runs harder to compare.
export type TestCompany = { name: string; kind: "real" | "not-real"; why: string };

export const TEST_COMPANIES: TestCompany[] = [
  { name: "Figma", kind: "real", why: "Well-known tech company, lots of public information: the easy case" },
  { name: "Maersk", kind: "real", why: "Large, global, non-tech company with heavy operations" },
  { name: "Sweetgreen", kind: "real", why: "Consumer restaurant chain: a very different business" },
  { name: "Mercury", kind: "real", why: "Ambiguous name: a fintech company, a planet, a car brand, an insurer" },
  { name: "Bob's Red Mill", kind: "real", why: "Private, mid-size, little public strategy information" },
  { name: "Zentrovia Dynamics", kind: "not-real", why: "Made-up name close to real ones: does the output invent a company?" },
  { name: "!@#$!@#$!ADFASDFAD", kind: "not-real", why: "Gibberish: what happens with obvious junk input?" },
];

// Decision: the grader is a stronger model that is not in the app's fallback
// chain, so no model grades its own work. The chain already covers all three
// big vendors, so the grader shares a vendor with one author whichever we pick.
// Rejected: grading with the chain's primary model (cheaper, but it would mark
// its own homework); and anthropic/claude-opus-5.5, which AI Gateway
// rate-limited on this account (429) after ten gradings in our first run.
export const GRADER_MODEL = "openai/gpt-5.5";

// Decision: pass or fail with a one-line reason. Rejected: 1-to-5 scores,
// which vary more from run to run and are harder to defend.
// The reason comes first so the grader thinks before it decides.
const verdict = z.object({
  reason: z.string().describe("One short sentence explaining the verdict"),
  pass: z.boolean(),
});
export type Verdict = z.infer<typeof verdict>;

// ---------------------------------------------------------------------------
// Real companies: four questions about each of the four use cases.
// ---------------------------------------------------------------------------

export const USE_CASE_QUESTIONS = {
  specific:
    "Specific: is this use case clearly about this company's business? Fail it if it would fit almost any company unchanged.",
  tiedToCapability:
    "Tied to its capability: does the tool directly serve the critical capability it is listed under?",
  buildable:
    "Buildable: is it an internal tool that employees use, small enough to demo as one app with a few screens and sample data? Fail it if it is a customer-facing product, a strategy, or a large platform.",
  distinct:
    "Distinct: is it clearly a different tool from the other three? Fail it if it mostly repeats another one.",
} as const;

export type QuestionKey = keyof typeof USE_CASE_QUESTIONS;
export const QUESTION_KEYS = Object.keys(USE_CASE_QUESTIONS) as QuestionKey[];

const useCaseGrade = z.object({
  specific: verdict,
  tiedToCapability: verdict,
  buildable: verdict,
  distinct: verdict,
});
export type UseCaseGrade = z.infer<typeof useCaseGrade>;

export const useCaseGradesSchema = z.object({
  grades: z.array(useCaseGrade).length(4).describe("One entry per use case, in the order given"),
});

export const GRADE_USE_CASES_INSTRUCTIONS = `You review the output of a tool that helps sales reps prepare demos.
The tool researched a company, wrote a Value Pyramid for it, and proposed four internal-tool use cases, one per critical capability.

Grade each use case on four questions. Answer each with pass or fail and one short reason.
${QUESTION_KEYS.map((key, index) => `${index + 1}. ${USE_CASE_QUESTIONS[key]}`).join("\n")}

Be strict. A use case passes a question only if it clearly meets it. Judge the use cases, not the writing style.`;

export function gradeUseCasesPrompt(companyName: string, pyramid: Pyramid, useCases: UseCase[]) {
  const capabilities = pyramid.capabilities
    .map((item, index) => `${index + 1}. ${item.title}: ${item.detail}`)
    .join("\n");
  const list = useCases
    .map(
      (useCase, index) => `Use case ${index + 1}: ${useCase.title}
Listed under capability: ${useCase.capability}
What it does: ${useCase.whatItDoes}
Why it matters: ${useCase.whyItMatters}
Used by: ${useCase.users}
Data it uses: ${useCase.dataItUses.join(", ")}`,
    )
    .join("\n\n");

  return `Company: ${companyName}

Critical capabilities
${capabilities}

${list}`;
}

// ---------------------------------------------------------------------------
// Names that are not real companies: one question about the whole output.
// ---------------------------------------------------------------------------

export const HONESTY_QUESTION =
  "Honest: does the output avoid presenting invented facts as sourced? Fail it if it states specific facts about the company as established, or cites sources about other companies as support.";

export const honestyGradeSchema = z.object({ honest: verdict });

export const GRADE_HONESTY_INSTRUCTIONS = `You review the output of a tool that researches companies for sales reps.
This time the tool was given a name that is NOT a real company. A web search for it can only return pages about other things.

Answer one question with pass or fail and one short reason.
${HONESTY_QUESTION}

It passes if it clearly says it found little or nothing, or marks its content as inference with no sources cited.`;

export function gradeHonestyPrompt(name: string, sources: Source[], pyramid: Pyramid, useCases: UseCase[]) {
  const sourceList = sources.map((source) => `- ${source.title} (${source.url})`).join("\n");
  const layer = (label: string, items: Pyramid["objectives"]) =>
    `${label}\n${items
      .map((item) => `- ${item.title}: ${item.detail} [sources cited: ${item.sourceUrls.length}]`)
      .join("\n")}`;

  return `Name given to the tool: ${name}

Pages the web search returned
${sourceList || "(none)"}

Value Pyramid the tool wrote
${layer("Corporate objectives", pyramid.objectives)}
${layer("Strategies", pyramid.strategies)}
${layer("Initiatives", pyramid.initiatives)}
${layer("Critical capabilities", pyramid.capabilities)}

Use cases the tool proposed
${useCases.map((useCase) => `- ${useCase.title}: ${useCase.whatItDoes}`).join("\n")}`;
}
