// Step 3: one model call turns the pyramid into 4 internal-tool use cases,
// one per critical capability.

import { callModel } from "@/lib/call-model";
import type { Pyramid } from "@/lib/pyramid";
import { attachCapabilities, useCaseListSchema, type UseCase } from "@/lib/use-cases";
import { PROPOSE_USE_CASES_INSTRUCTIONS, proposeUseCasesPrompt } from "@/prompts/propose-use-cases";
import { reportProgress } from "../report-progress";

export async function proposeUseCases(companyName: string, pyramid: Pyramid): Promise<UseCase[]> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "proposeUseCases", status: "started" });

  const { output, info } = await callModel({
    task: "propose-use-cases",
    instructions: PROPOSE_USE_CASES_INSTRUCTIONS,
    prompt: proposeUseCasesPrompt(companyName, pyramid),
    schema: useCaseListSchema,
  });

  const useCases = attachCapabilities(output.useCases, pyramid);

  await reportProgress({
    step: "proposeUseCases",
    status: "finished",
    ms: Date.now() - startedAt,
    modelCall: info,
    useCases,
  });
  return useCases;
}
