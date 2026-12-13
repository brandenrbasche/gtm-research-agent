// Step 2 of the run: one model call turns the company's web sources into
// a Value Pyramid. This is the first call through AI Gateway.
//
// Retries: if the call fails (provider error, timeout, or an answer that
// doesn't match the schema), the step throws and Workflow retries it.
// The run page shows that as a second attempt.

import { callModel } from "@/lib/call-model";
import { keepOnlyRealSources, pyramidSchema, type Pyramid } from "@/lib/pyramid";
import type { Finding } from "@/lib/tavily";
import { BUILD_PYRAMID_INSTRUCTIONS, buildPyramidPrompt } from "@/prompts/build-pyramid";
import { reportProgress } from "../report-progress";

export async function buildPyramid(companyName: string, findings: Finding[]): Promise<Pyramid> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "buildPyramid", status: "started" });

  const { output, info } = await callModel({
    task: "build-pyramid",
    instructions: BUILD_PYRAMID_INSTRUCTIONS,
    prompt: buildPyramidPrompt(companyName, findings),
    schema: pyramidSchema,
  });
  const pyramid = keepOnlyRealSources(output, findings.map((finding) => finding.url));

  await reportProgress({
    step: "buildPyramid",
    status: "finished",
    ms: Date.now() - startedAt,
    modelCall: info,
    pyramid,
  });
  return pyramid;
}
