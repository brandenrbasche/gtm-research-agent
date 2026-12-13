// Which models every model call uses, in fallback order.
//
// Decision: the order is configuration, read from the MODEL_CHAIN environment
// variable, so routing changes with a redeploy and no code change.
// Rejected: a constant in code only (needs a code change), and an AI Gateway
// virtual model (dashboard configuration we haven't researched yet).
//
// MODEL_CHAIN is comma-separated: the first model is the primary, the rest are
// fallbacks AI Gateway tries in order if the one before it fails.
// Example: MODEL_CHAIN="anthropic/claude-sonnet-5.5,openai/gpt-5.4-mini"

// Decision: mid-tier models, a different provider at each level, so one
// provider's outage doesn't take down the whole chain. Speed for the rep
// matters more here than deep reasoning.
// Rejected: anthropic/claude-haiku-5.5 as primary; faster and cheaper, kept as
// an option if we need more speed.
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
