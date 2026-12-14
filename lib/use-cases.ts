// The shape of the use cases the model proposes. Each .describe() is sent to
// the model as guidance for that field.

import { z } from "zod";
import type { Pyramid } from "./pyramid";

const useCaseSchema = z.object({
  title: z.string().describe("A short name for the internal tool, 2 to 6 words"),
  whyItMatters: z
    .string()
    .describe("One or two sentences tying the tool to a specific objective or initiative in the pyramid"),
  users: z.string().describe("Which team or role uses it day to day, e.g. 'Finance operations analysts'"),
  // The next two fields become the coding agent's brief, so we don't ask the
  // model again.
  whatItDoes: z
    .string()
    .describe("Two or three sentences on what the tool shows and lets people do, e.g. review, approve, edit, track"),
  dataItUses: z
    .array(z.string())
    .describe("The main kinds of records it works with, as plain plural nouns, e.g. 'shipments', 'carriers', 'invoices'"),
});

// Decision: exactly 4 use cases, one per critical capability, in the same
// order, so the link is the position. Rejected: 6 use cases, which needs a way
// to link each to a capability and to check every capability is covered.
export const useCaseListSchema = z.object({
  useCases: z
    .array(useCaseSchema)
    .length(4)
    .describe("Exactly 4 use cases, in the same order as the 4 capabilities: use case 1 serves capability 1, and so on"),
});

// A use case plus its capability title, attached by position so the model
// can't mismatch them.
export type UseCase = z.infer<typeof useCaseSchema> & { capability: string };

// Use case 1 serves capability 1, and so on. Used by the proposeUseCases step
// and the eval.
export function attachCapabilities(
  useCases: z.infer<typeof useCaseSchema>[],
  pyramid: Pyramid,
): UseCase[] {
  return useCases.map((useCase, index) => ({
    ...useCase,
    capability: pyramid.capabilities[index].title,
  }));
}
