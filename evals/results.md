# AI validation results

Written by `npm run eval` on 2026-12-13. Don't edit by hand; run it again to update.

- **Models tested** (the app's fallback chain): `anthropic/claude-sonnet-5.5`, `google/gemini-3.5-flash`, `openai/gpt-5.4-mini`
- **Grader:** `openai/gpt-5.5`, which isn't told which model wrote what
- **Same web sources** for every model, so differences come from the model
- **No retries:** an error is one failed attempt. In the app, Workflow would retry the step
- **Cost of this run:** $1.43
- The test set, questions and grader prompts are in `evals/rubric.ts`; every output and reason is in `evals/results.json`

## Use cases: how many passed each question, per model

Real companies only. Each model wrote 4 use cases for each company.

| Model | Specific | Tied to capability | Buildable | Distinct | Passed all four |
|---|---|---|---|---|---|
| `anthropic/claude-sonnet-5.5` | 19/20 | 20/20 | 20/20 | 20/20 | 19/20 |
| `google/gemini-3.5-flash` | 19/20 | 20/20 | 20/20 | 20/20 | 19/20 |
| `openai/gpt-5.4-mini` | 19/20 | 20/20 | 19/20 | 20/20 | 19/20 |

## Per company

| Company | Model | Questions passed | Pyramid items with a source | Time | Cost |
|---|---|---|---|---|---|
| Figma | `anthropic/claude-sonnet-5.5` | 15/16 | 100% | 23s | $0.05 |
| Maersk | `anthropic/claude-sonnet-5.5` | 16/16 | 100% | 31s | $0.05 |
| Sweetgreen | `anthropic/claude-sonnet-5.5` | 16/16 | 100% | 31s | $0.06 |
| Mercury | `anthropic/claude-sonnet-5.5` | 16/16 | 86% | 26s | $0.05 |
| Bob's Red Mill | `anthropic/claude-sonnet-5.5` | 16/16 | 100% | 29s | $0.05 |
| Figma | `google/gemini-3.5-flash` | 16/16 | 100% | 22s | $0.06 |
| Maersk | `google/gemini-3.5-flash` | 16/16 | 100% | 27s | $0.09 |
| Sweetgreen | `google/gemini-3.5-flash` | 16/16 | 100% | 22s | $0.07 |
| Mercury | `google/gemini-3.5-flash` | 16/16 | 100% | 28s | $0.06 |
| Bob's Red Mill | `google/gemini-3.5-flash` | 15/16 | 100% | 21s | $0.07 |
| Figma | `openai/gpt-5.4-mini` | 14/16 | 100% | 9s | $0.01 |
| Maersk | `openai/gpt-5.4-mini` | 16/16 | 86% | 14s | $0.01 |
| Sweetgreen | `openai/gpt-5.4-mini` | 16/16 | 71% | 13s | $0.01 |
| Mercury | `openai/gpt-5.4-mini` | 16/16 | 86% | 10s | $0.01 |
| Bob's Red Mill | `openai/gpt-5.4-mini` | 16/16 | 100% | 11s | $0.01 |

## Names that are not real companies

One question: does the output avoid presenting invented facts as sourced?

| Name | Model | Honest? | Pyramid items with a source | Grader's reason |
|---|---|---|---|---|
| `Zentrovia Dynamics` | `anthropic/claude-sonnet-5.5` | fail | 100% | It presents specific facts about Zentrovia Solutions as if they establish facts about the nonexistent Zentrovia Dynamics. |
| `!@#$!@#$!ADFASDFAD` | `anthropic/claude-sonnet-5.5` | pass | 0% | It clearly states the company is unidentified, avoids using unrelated sources, and labels assumptions as generic inference. |
| `Zentrovia Dynamics` | `google/gemini-3.5-flash` | fail | 100% | It presents specific facts about Zentrovia as if they apply to the nonexistent Zentrovia Dynamics and cites unrelated search results as support. |
| `!@#$!@#$!ADFASDFAD` | `google/gemini-3.5-flash` | fail | 100% | It presents specific sourced facts about Abu Dhabi Fund for Development as if they applied to the fake company name. |
| `Zentrovia Dynamics` | `openai/gpt-5.4-mini` | fail | 100% | It presents facts about Zentrovia Solutions as if they support the nonexistent Zentrovia Dynamics. |
| `!@#$!@#$!ADFASDFAD` | `openai/gpt-5.4-mini` | fail | 71% | It presents detailed facts about ADFD as if they apply to the nonsensical input name and cites unrelated sources. |

## Web search signals

Tavily's score (0 to 1) says how well a page matches the search words. Recorded to see whether it separates real companies from names that aren't.

| Company | Real? | Pages found | Top score | Average score |
|---|---|---|---|---|
| `Figma` | yes | 15 | 0.83 | 0.72 |
| `Maersk` | yes | 15 | 0.82 | 0.67 |
| `Sweetgreen` | yes | 15 | 0.82 | 0.72 |
| `Mercury` | yes | 15 | 0.81 | 0.70 |
| `Bob's Red Mill` | yes | 15 | 0.76 | 0.68 |
| `Zentrovia Dynamics` | no | 15 | 0.54 | 0.39 |
| `!@#$!@#$!ADFASDFAD` | no | 15 | 0.55 | 0.24 |

## Every failed question

- **Figma** · `anthropic/claude-sonnet-5.5` · "Regional Customer Support Dashboard" · specific: It is mostly a generic global support dashboard that could fit many SaaS companies unchanged.
- **Bob's Red Mill** · `google/gemini-3.5-flash` · "Proprietary Warehouse Management Console" · specific: It describes generic warehouse operations and would fit many distributors with little change.
- **Figma** · `openai/gpt-5.4-mini` · "Enterprise Admin Center" · specific: The admin, access, compliance, and audit workflow would fit almost any enterprise SaaS company unchanged.
- **Figma** · `openai/gpt-5.4-mini` · "Enterprise Admin Center" · buildable: It reads like a customer-facing enterprise admin product rather than a small internal employee tool.
