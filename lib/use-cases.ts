// The shape of the internal-tool use cases the model proposes from the pyramid.
// The .describe() text is sent to the model as guidance for each field.

import { z } from "zod";
import type { Pyramid } from "./pyramid";

const useCaseSchema = z.object({
  title: z.string().describe("A short name for the internal tool, 2 to 6 words"),
  whyItMatters: z
    .string()
    .describe("One or two sentences tying the tool to a specific objective or initiative in the pyramid"),
  users: z.string().describe("Which team or role uses it day to day, e.g. 'Finance operations analysts'"),
  // The next two fields are the brief the provisioning step will hand to the
  // agent that builds the Retool app, so we don't have to ask the model again.
  whatItDoes: z
    .string()
    .describe("Two or three sentences on what the tool shows and lets people do, e.g. review, approve, edit, track"),
  dataItUses: z
    .array(z.string())
    .describe("The main kinds of records it works with, as plain plural nouns, e.g. 'shipments', 'carriers', 'invoices'"),
});

// Decision: exactly 4 use cases, one per critical capability, in the same order.
// Rejected: 6 use cases (the original brief), which gives the rep more choice
// but needs a way to link each one to a capability and to check every
// capability is covered. With one per capability, the link is the position.
export const useCaseListSchema = z.object({
  useCases: z
    .array(useCaseSchema)
    .length(4)
    .describe("Exactly 4 use cases, in the same order as the 4 capabilities: use case 1 serves capability 1, and so on"),
});

// What the model returns for one use case, plus the capability title, which
// the step adds by position so the model can't mismatch it.
export type UseCase = z.infer<typeof useCaseSchema> & { capability: string };

// Use case 1 serves capability 1, and so on. We attach the capability here,
// by position, rather than asking the model to name it.
// Used by the proposeUseCases step and by the eval script.
export function attachCapabilities(
  useCases: z.infer<typeof useCaseSchema>[],
  pyramid: Pyramid,
): UseCase[] {
  return useCases.map((useCase, index) => ({
    ...useCase,
    capability: pyramid.capabilities[index].title,
  }));
}
