// The models every call uses, in fallback order.
//
// Decision: the order is config (MODEL_CHAIN), so routing changes with a
// redeploy, not a code change. Rejected: a constant in code; an AI Gateway
// virtual model (dashboard config we haven't researched).
//
// MODEL_CHAIN is comma-separated: the primary first, then the fallbacks AI
// Gateway tries in order.
// Example: MODEL_CHAIN="anthropic/claude-sonnet-5.5,openai/gpt-5.4-mini"

// Decision: mid-tier models, a different provider at each level, so one
// provider's outage can't take down the chain. Speed matters more here than
// deep reasoning.
// Rejected: claude-haiku-5.5 as primary (faster and cheaper; an option if we
// need more speed).
const DEFAULT_MODEL_CHAIN = [
  "anthropic/claude-sonnet-5.5",
  "google/gemini-3.5-flash",
  "openai/gpt-5.4-mini",
];

export function getModelChain() {
  const chain = process.env.MODEL_CHAIN
    ? process.env.MODEL_CHAIN.split(",").map((model) => model.trim()).filter(Boolean)
    : DEFAULT_MODEL_CHAIN;

  const [primary, ...fallbacks] = chain;
  return { primary, fallbacks };
}
