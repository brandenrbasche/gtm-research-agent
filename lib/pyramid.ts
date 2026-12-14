// The shape of a value pyramid, from the boardroom down to the capabilities the
// business needs. The AI SDK checks the model's answer against it, and each
// .describe() is sent to the model as guidance for that field.

import { z } from "zod";

// Every item in every layer has the same shape, so the page draws them all
// the same way.
const pyramidItem = z.object({
  title: z.string().describe("A short label, 2 to 6 words"),
  detail: z.string().describe("One or two plain sentences explaining it for this company"),
  // Decision: every item cites its sources. Rejected: uncited output, which is
  // harder for the rep to trust or check.
  sourceUrls: z
    .array(z.string())
    .describe(
      "URLs of the provided sources that support this item. Use only URLs from the sources given. Leave empty if it is an inference.",
    ),
});

export const pyramidSchema = z.object({
  objectives: z
    .array(pyramidItem)
    .describe("2 or 3 corporate objectives: the outcomes leadership is measured on, such as growth, margin or risk"),
  strategies: z
    .array(pyramidItem)
    .describe("2 or 3 strategies: how the company plans to reach those objectives"),
  initiatives: z
    .array(pyramidItem)
    .describe("3 or 4 initiatives: concrete programs or projects underway that carry out the strategies"),
  capabilities: z
    .array(pyramidItem)
    .length(4)
    .describe("Exactly 4 critical capabilities: what the business must be able to do well to deliver the initiatives"),
});

export type Pyramid = z.infer<typeof pyramidSchema>;
export type PyramidItem = z.infer<typeof pyramidItem>;

// A model can invent a plausible-looking URL. Drop any cited URL that wasn't
// in the sources we gave it, so every link the rep sees is real.
// Used by the buildPyramid step and by the eval script.
export function keepOnlyRealSources(pyramid: Pyramid, realUrls: string[]): Pyramid {
  const real = new Set(realUrls);
  const clean = (items: PyramidItem[]) =>
    items.map((item) => ({ ...item, sourceUrls: item.sourceUrls.filter((url) => real.has(url)) }));

  return {
    objectives: clean(pyramid.objectives),
    strategies: clean(pyramid.strategies),
    initiatives: clean(pyramid.initiatives),
    capabilities: clean(pyramid.capabilities),
  };
}
