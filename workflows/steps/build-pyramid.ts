// Step 3 of the run: one model call turns the account and its web sources into
// a Value Pyramid. This is the first call through AI Gateway.
//
// Retries: if the call fails (provider error, timeout, or an answer that
// doesn't match the schema), the step throws and Workflow retries it.
// The run page shows that as a second attempt.

import { callModel } from "@/lib/call-model";
import { pyramidSchema, type Pyramid } from "@/lib/pyramid";
import type { Finding } from "@/lib/tavily";
import { BUILD_PYRAMID_INSTRUCTIONS, buildPyramidPrompt } from "@/prompts/build-pyramid";
import { reportProgress } from "../report-progress";
import type { Account } from "./load-account";

export async function buildPyramid(account: Account, findings: Finding[]): Promise<Pyramid> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "buildPyramid", status: "started" });

  const { output, info } = await callModel({
    task: "build-pyramid",
    instructions: BUILD_PYRAMID_INSTRUCTIONS,
    prompt: buildPyramidPrompt(account, findings),
    schema: pyramidSchema,
  });
  const pyramid = keepOnlyRealSources(output, findings);

  await reportProgress({
    step: "buildPyramid",
    status: "finished",
    ms: Date.now() - startedAt,
    modelCall: info,
    pyramid,
  });
  return pyramid;
}

// A model can invent a plausible-looking URL. Drop any cited URL that wasn't
// in the sources we gave it, so every link the rep sees is real.
function keepOnlyRealSources(pyramid: Pyramid, findings: Finding[]): Pyramid {
  const realUrls = new Set(findings.map((finding) => finding.url));
  const clean = (items: Pyramid["objectives"]) =>
    items.map((item) => ({ ...item, sourceUrls: item.sourceUrls.filter((url) => realUrls.has(url)) }));

  return {
    objectives: clean(pyramid.objectives),
    strategies: clean(pyramid.strategies),
    initiatives: clean(pyramid.initiatives),
    capabilities: clean(pyramid.capabilities),
  };
}
