// The prompt for the use-case step. Kept in its own file so the wording can be
// reviewed and changed without touching the step's code.
// All wording here is original to this project.

import type { Pyramid } from "@/lib/pyramid";
import type { Account } from "@/workflows/steps/load-account";

export const PROPOSE_USE_CASES_INSTRUCTIONS = `You help a sales rep pick a demo for a first conversation with a company.

You are given the company's Value Pyramid: its objectives, strategies, initiatives and four critical capabilities.
Propose exactly four internal tools, one for each critical capability, in the same order.

Each tool must be:
- An internal tool that employees use, not a customer-facing product. Good examples: a dashboard, a review or approval queue, a record editor, an operations console.
- Small enough to demo as a single app with a few screens, built on the company's own data.
- Clearly linked to the capability it serves and to an objective or initiative in the pyramid.

Write plainly for a sales rep. No jargon, no hype.`;

export function proposeUseCasesPrompt(account: Account, pyramid: Pyramid) {
  // Decision: send the pyramid, not the raw web sources. The pyramid already
  // distills the research, so the prompt is smaller, which is faster and cheaper.
  // Rejected: sending the sources too, for a little more grounding at more cost.
  const list = (items: Pyramid["objectives"]) =>
    items.map((item, index) => `${index + 1}. ${item.title}: ${item.detail}`).join("\n");

  return `Account
Name: ${account.name}
Industry: ${account.industry}

Corporate objectives
${list(pyramid.objectives)}

Strategies
${list(pyramid.strategies)}

Initiatives
${list(pyramid.initiatives)}

Critical capabilities (propose one tool for each, in this order)
${list(pyramid.capabilities)}`;
}
