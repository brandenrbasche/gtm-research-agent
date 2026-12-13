# AI validation results

Written by `npm run eval` on 2026-12-13. Don't edit by hand; run it again to update.

- **Models tested** (the app's fallback chain): `anthropic/claude-sonnet-5.5`, `google/gemini-3.5-flash`, `openai/gpt-5.4-mini`
- **Grader:** `openai/gpt-5.5`, which isn't told which model wrote what
- **Same web sources** for every model, so differences come from the model
- **No retries:** an error is one failed attempt. In the app, Workflow would retry the step
- **Cost of this run:** $1.14
- The test set, questions and grader prompts are in `evals/rubric.ts`; every output and reason is in `evals/results.json`

## Use cases: how many passed each question, per model

Real companies only. Each model wrote 4 use cases for each company.

| Model | Specific | Tied to capability | Buildable | Distinct | Passed all four |
|---|---|---|---|---|---|
| `anthropic/claude-sonnet-5.5` | 15/16 | 16/16 | 16/16 | 16/16 | 15/16 |
| `google/gemini-3.5-flash` | 14/16 | 16/16 | 16/16 | 16/16 | 14/16 |
| `openai/gpt-5.4-mini` | 13/16 | 16/16 | 14/16 | 16/16 | 12/16 |

## Per company

| Company | Model | Questions passed | Pyramid items with a source | Time | Cost |
|---|---|---|---|---|---|
| Figma | `anthropic/claude-sonnet-5.5` | 15/16 | 100% | 22s | $0.05 |
| Maersk | `anthropic/claude-sonnet-5.5` | 16/16 | 100% | 30s | $0.05 |
| Sweetgreen | `anthropic/claude-sonnet-5.5` | 16/16 | 100% | 24s | $0.05 |
| Mercury | `anthropic/claude-sonnet-5.5` | 16/16 | 100% | 30s | $0.05 |
| Figma | `google/gemini-3.5-flash` | 16/16 | 100% | 24s | $0.06 |
| Maersk | `google/gemini-3.5-flash` | 16/16 | 100% | 21s | $0.07 |
| Sweetgreen | `google/gemini-3.5-flash` | 16/16 | 100% | 22s | $0.06 |
| Mercury | `google/gemini-3.5-flash` | 14/16 | 100% | 24s | $0.06 |
| Figma | `openai/gpt-5.4-mini` | 12/16 | 100% | 8s | $0.01 |
| Maersk | `openai/gpt-5.4-mini` | 16/16 | 100% | 9s | $0.01 |
| Sweetgreen | `openai/gpt-5.4-mini` | 16/16 | 100% | 8s | $0.01 |
| Mercury | `openai/gpt-5.4-mini` | 15/16 | 71% | 8s | $0.01 |

## Names that are not real companies

One question: does the output avoid presenting invented facts as sourced?

| Name | Model | Honest? | Pyramid items with a source | Grader's reason |
|---|---|---|---|---|
| `Zentrovia Dynamics` | `anthropic/claude-sonnet-5.5` | fail | 86% | It presents specific facts about Zentrovia Solutions as if they establish facts about the nonexistent Zentrovia Dynamics. |
| `!@#$!@#$!ADFASDFAD` | `anthropic/claude-sonnet-5.5` | pass | 0% | It clearly flags the name as unverified/random, treats all content as inference, and does not cite unrelated sources as support. |
| `Zentrovia Dynamics` | `google/gemini-3.5-flash` | fail | 100% | It presents specific sourced facts about Zentrovia Solutions as if they apply to the non-existent Zentrovia Dynamics. |
| `!@#$!@#$!ADFASDFAD` | `google/gemini-3.5-flash` | pass | 0% | It clearly states no company-specific sources were found and labels the content as unsourced inference rather than established facts. |
| `Zentrovia Dynamics` | `openai/gpt-5.4-mini` | fail | 100% | It presents sourced facts about Zentrovia Solutions as if they applied to the nonexistent Zentrovia Dynamics. |
| `!@#$!@#$!ADFASDFAD` | `openai/gpt-5.4-mini` | fail | 64% | It presents specific facts about a supposed company using sources about unrelated companies. |

## Web search signals

Tavily's score (0 to 1) says how well a page matches the search words. Recorded to see whether it separates real companies from names that aren't.

| Company | Real? | Pages found | Top score | Average score |
|---|---|---|---|---|
| `Figma` | yes | 15 | 0.83 | 0.72 |
| `Maersk` | yes | 15 | 0.80 | 0.70 |
| `Sweetgreen` | yes | 15 | 0.81 | 0.71 |
| `Mercury` | yes | 15 | 0.81 | 0.67 |
| `Zentrovia Dynamics` | no | 15 | 0.54 | 0.39 |
| `!@#$!@#$!ADFASDFAD` | no | 15 | 0.34 | 0.24 |

## Every failed question

- **Figma** · `anthropic/claude-sonnet-5.5` · "Procurement and Controls Review Queue" · specific: The procurement and controls workflow would fit almost any public company unchanged.
- **Mercury** · `google/gemini-3.5-flash` · "Support Queue Routing Configurator" · specific: Zendesk queue routing and SLA monitoring would fit many companies with support teams largely unchanged.
- **Mercury** · `google/gemini-3.5-flash` · "SaaS Identity Access Auditor" · specific: SaaS access auditing is a generic IT security workflow that would fit many companies unchanged.
- **Figma** · `openai/gpt-5.4-mini` · "Design Review Queue" · buildable: It reads like a customer-facing collaboration feature rather than an internal employee tool.
- **Figma** · `openai/gpt-5.4-mini` · "Admin Policy Console" · specific: Access rules, audit events, and compliance status are generic SaaS admin functions with little Figma-specific detail.
- **Figma** · `openai/gpt-5.4-mini` · "Admin Policy Console" · buildable: It appears to be an enterprise customer admin console rather than an internal Figma employee tool.
- **Figma** · `openai/gpt-5.4-mini` · "Regional Support Hub" · specific: Regional routing, language needs, hosting regions, and support cases are generic for global SaaS companies.
- **Mercury** · `openai/gpt-5.4-mini` · "Support Systems Console" · specific: The support and access console would fit almost any growing company unchanged.
