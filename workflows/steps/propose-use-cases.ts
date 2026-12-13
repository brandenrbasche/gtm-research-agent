// Step 4 of the run: one model call turns the pyramid into four internal-tool
// use cases, one per critical capability. Same model plumbing as the pyramid
// step: fallbacks, a single retry layer, and model/cost reporting come from
// callModel.

import { callModel } from "@/lib/call-model";
import type { Pyramid } from "@/lib/pyramid";
import { useCaseListSchema, type UseCase } from "@/lib/use-cases";
import { PROPOSE_USE_CASES_INSTRUCTIONS, proposeUseCasesPrompt } from "@/prompts/propose-use-cases";
import { reportProgress } from "../report-progress";
import type { Account } from "./load-account";

export async function proposeUseCases(account: Account, pyramid: Pyramid): Promise<UseCase[]> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "proposeUseCases", status: "started" });

  const { output, info } = await callModel({
    task: "propose-use-cases",
    instructions: PROPOSE_USE_CASES_INSTRUCTIONS,
    prompt: proposeUseCasesPrompt(account, pyramid),
    schema: useCaseListSchema,
  });

  // Use case 1 serves capability 1, and so on. We attach the capability here,
  // by position, rather than asking the model to name it.
  const useCases = output.useCases.map((useCase, index) => ({
    ...useCase,
    capability: pyramid.capabilities[index].title,
  }));

  await reportProgress({
    step: "proposeUseCases",
    status: "finished",
    ms: Date.now() - startedAt,
    modelCall: info,
    useCases,
  });
  return useCases;
}
