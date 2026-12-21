# Retool GTM Demo App Generator

At Retool, I built an internal app that helps BDRs and AEs (many of them non-technical) generate Retool demo apps tailored to their accounts. It researches the account, ties what it finds to the company's goals, suggests use cases the prospect is likely to care about, and builds the one the rep picks.

This repo rebuilds the core of that app on Vercel. It fixes the internal version's main problems: runs that time out, runs that are lost when you close the tab, no control over the model, and no way to build apps with the Retool CLI. You can read more about the problem statement, architecture, rollout plan and success measures in [this document](https://docs.google.com/document/d/1F0KtJPRbG3R2uapB9zdSm4yd38CTLLjS6N-LN65wf98/edit?usp=sharing). This README covers how it's built and where to find things.

**Live demo:** https://gtm-research-agent-pi.vercel.app
Type any real company (for example: Figma).

> **Note on the generated Retool apps:** they're published to my personal Retool org, so only I can open them. The run page shows a screenshot of the built app, so you can see the result without a Retool login (runs from before I added this only have the link). I'm happy to walk through any app live.

## How it works

```mermaid
flowchart LR
  A[Rep types a company] --> B[Search the web<br/>Tavily API]
  B --> C[Value pyramid<br/>1 model call]
  C --> D[4 use cases<br/>1 model call]
  D --> E{Rep picks use case<br/>run pauses up to 7 days}
  E --> F[Vercel Sandbox<br/>coding agent builds the app<br/>with the Retool CLI]
  F --> G[Published Retool app<br/>and a screenshot]
```

1. **Research:** the Tavily API searches the web for the company.
2. **Value pyramid:** one model call fills four layers: corporate objectives, strategies, initiatives, and four critical capabilities. Each item cites its sources.
3. **Use cases:** one model call proposes 4 internal tools, one for each critical capability.
4. **Pick:** the run pauses until the rep selects a use case.
5. **Build:** a coding agent in a Vercel Sandbox writes the app, and the Retool CLI checks, pushes and publishes it. While it publishes, the sandbox takes a screenshot of the app for the run page.

The run page streams each step live: which model answered, how long it took and what it cost. Every run has its own URL, so you can close the tab and come back.

Unlike the internal version, this demo uses web research only. Salesforce, support tickets, Gong calls and the production use-case library are left out.

**A finished run:**

![A finished run page: the link to the Retool app, with a screenshot of the app below it](docs/images/run-page.png)

**The app it built:**

![The first screen of the Retool app built in that run](docs/images/retool-app.png)

## How Vercel is used

| Product | What it does here | Where |
|---|---|---|
| **Workflow** | The whole run is one durable workflow. Each step's result is saved, so a crash, deploy or closed tab resumes from the last finished step. The rep's pick is a hook: no compute while it waits, for up to 7 days. During the build, the workflow checks the agent every 15 seconds and sleeps in between. | [workflows/research-account.ts](workflows/research-account.ts), [workflows/provision-app.ts](workflows/provision-app.ts) |
| **AI Gateway** | Every model call, including the coding agent's. The fallback order is the `MODEL_CHAIN` env var (Claude Sonnet 5.5 → Gemini 3.5 Flash → GPT-5.4 mini, one provider each). Each response reports which model answered, which failed and the cost. | [lib/models.ts](lib/models.ts), [lib/call-model.ts](lib/call-model.ts) |
| **AI SDK** | `generateText` with structured output. A Zod schema defines the answer, validates it and types it. SDK retries are off, so the Workflow step is the only retry layer. | [lib/call-model.ts](lib/call-model.ts), [lib/pyramid.ts](lib/pyramid.ts), [lib/use-cases.ts](lib/use-cases.ts) |
| **Vercel Sandbox** | A throwaway VM for code an LLM wrote. Claude Code runs from a snapshot with the [Retool CLI](https://docs.retool.com/build/apps/guides/create/cli) preinstalled. Managed AI Gateway credentials mean no API key inside the VM. | [lib/retool-sandbox.ts](lib/retool-sandbox.ts), [workflows/steps/build-retool-app.ts](workflows/steps/build-retool-app.ts) |
| **Vercel Blob** | Stores the screenshot of each built app. The workflow uploads it, so the sandbox never gets Blob access. | [workflows/steps/build-retool-app.ts](workflows/steps/build-retool-app.ts) |
| **Next.js 16 Cache Components** | Static shells, with changing parts streamed in. Finished runs are cached; live runs aren't (see below). | [app/runs/[runId]/page.tsx](app/runs/[runId]/page.tsx) |

**What's static, cached and live:**
- **Home:** a static shell. The recent-runs list is read on each request and streamed in.
- **A live run:** a static shell. Progress streams from the workflow ([app/api/runs/[runId]/stream/route.ts](app/api/runs/[runId]/stream/route.ts)).
- **A finished run:** rendered on its first visit, then served from cache (`cacheLife("max")`). It can never change, so nothing needs clearing.

## Failure handling and cost

- **A model fails:** AI Gateway tries other providers for the same model, then the next model in the chain. The run page shows "Fell back from …".
- **A step fails:** Workflow retries it.
- **The Retool build fails:** the rep gets a placeholder link and the reason.
- **The screenshot fails:** the run carries on, and the page shows only the app's link.
- **Saving to Postgres fails:** the run carries on, because the rep is watching the live result.
- **The search finds little about the company:** a warning shows when Tavily's average match score is below 0.5.

Model spend is about $0.20 per built app with Sonnet as primary: about $0.05 for research and about $0.15 for the coding agent. That doesn't include Tavily or Sandbox time.

## How I validated the AI

`npm run eval` ([evals/run-eval.mts](evals/run-eval.mts), rubric in [evals/rubric.ts](evals/rubric.ts)) runs 6 fixed inputs through **every model in the fallback chain**:
- 4 real companies, one with an ambiguous name;
- 1 made-up company;
- 1 gibberish string.

A separate grader model (`openai/gpt-5.5`) answers pass/fail questions about each use case: is it specific, tied to its capability, buildable, and distinct?

The latest results are in [evals/results.md](evals/results.md).

For the Retool apps, `retool push` runs Retool's own checks and refuses an app that fails them.

## Run it locally

You need a Vercel account, a Tavily API key, and a Retool org with an API token.

```bash
npm install
vercel link && vercel env pull .env.local   # Neon, AI Gateway, Sandbox and Blob credentials
npm run db:migrate                          # creates the tables
npm run sandbox:snapshot                    # builds the sandbox snapshot; save the printed SANDBOX_SNAPSHOT_ID
npm run dev
```

Environment variables:
- `DATABASE_URL`
- `TAVILY_API_KEY`
- `RETOOL_HOST` (e.g. `yourorg.retool.com`)
- `RETOOL_TOKEN` (needs the `react_apps:write` scope)
- `SANDBOX_SNAPSHOT_ID` (optional; without it, each build installs the tools itself, which is a little slower, and skips the screenshot)
- `BLOB_STORE_ID` (from a public Vercel Blob store connected to the project)
- `AI_GATEWAY_API_KEY` (local only; on Vercel it uses OIDC)
- `MODEL_CHAIN` (optional; comma-separated, primary first)

## Codebase

```
app/            pages and API routes (start a run, stream progress, pick, cancel)
workflows/      the durable run: research-account.ts orchestrates, steps/ does the work
lib/            model calls, search, database, sandbox helpers
prompts/        every prompt the app sends
evals/          the test set, rubric and latest results
scripts/        builds the sandbox snapshot and runs a sandbox smoke test
db/schema.sql   the two tables
```