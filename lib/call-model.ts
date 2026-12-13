// Every model call in the app goes through this one function, so routing,
// retries and the model/cost reporting are set in one place.
//
// The model string (e.g. "anthropic/claude-sonnet-5.5") routes through
// AI Gateway automatically. Locally it authenticates with AI_GATEWAY_API_KEY;
// on Vercel it uses the project's OIDC identity, so no key is needed there.

import { generateText, Output } from "ai";
import type { z } from "zod";
import type { ModelCallInfo } from "./progress-events";
// ".ts" so the eval script, which plain Node runs, can import this file too.
import { getModelChain } from "./models.ts";

// A model call that takes longer than this fails, and the Workflow step retries.
const TIMEOUT_MS = 90_000;

type CallModelInput<T> = {
  task: string; // short label, e.g. "build-pyramid"; sent to AI Gateway as a tag
  instructions: string; // the system prompt
  prompt: string;
  schema: z.ZodType<T>; // the shape the answer must have; the answer is checked against it
  // Only the eval script sets this: use exactly this model, with no fallbacks,
  // so each model in the chain can be tested on its own.
  model?: string;
};

export async function callModel<T>(
  input: CallModelInput<T>,
): Promise<{ output: T; info: ModelCallInfo }> {
  const { primary, fallbacks } = input.model
    ? { primary: input.model, fallbacks: [] }
    : getModelChain();
  const startedAt = Date.now();

  const result = await generateText({
    model: primary,
    instructions: input.instructions,
    prompt: input.prompt,
    output: Output.object({ name: input.task, schema: input.schema }),
    // Decision: no AI SDK retries; the Workflow step is the only retry layer.
    // Rejected: the default of 2, which inside a step that Workflow retries 3
    // times could turn one failing call into 12, none of them visible on the
    // run page. The gateway already fails over across providers and models.
    maxRetries: 0,
    timeout: TIMEOUT_MS,
    providerOptions: {
      gateway: {
        models: fallbacks, // tried in order if the primary fails
        // Lets AI Gateway's reporting endpoint group cost by task. That endpoint
        // needs a Pro or Enterprise plan; the dashboard itself doesn't show tags.
        tags: [input.task],
      },
    },
  });

  return {
    output: result.output as T,
    info: describeModelCall(result.providerMetadata?.gateway, primary, Date.now() - startedAt),
  };
}

// The parts of AI Gateway's response metadata we read. Shape from
// vercel.com/docs/ai-gateway/models-and-providers/provider-filtering-and-ordering
type GatewayMetadata = {
  cost?: string; // decimal string, in US dollars
  routing?: {
    finalProvider?: string;
    modelAttempts?: { canonicalSlug: string; success: boolean }[];
  };
};

// Works out which model actually answered, which ones failed before it,
// and what the call cost.
function describeModelCall(metadata: unknown, primary: string, ms: number): ModelCallInfo {
  const gateway = (metadata ?? {}) as GatewayMetadata;
  const attempts = gateway.routing?.modelAttempts ?? [];

  return {
    model: attempts.find((attempt) => attempt.success)?.canonicalSlug ?? primary,
    provider: gateway.routing?.finalProvider ?? "unknown",
    cost: Number(gateway.cost ?? 0),
    ms,
    failedModels: attempts.filter((attempt) => !attempt.success).map((a) => a.canonicalSlug),
  };
}
