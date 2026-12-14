# Retool GTM Demo App Generator

At Retool, I built an internal app that helps BDRs and AEs (many of them non-technical) generate high-quality Retool demo apps tailored to their accounts. It runs research on the account, ties what it finds to the company's goals, suggests use cases the prospect is likely to care about, and then builds the use case the rep selects via Retool MCP. It works in production today, but its architecture runs into a few problems:

- **Account research alone takes about 90 seconds,** and generating the app with Retool MCP takes longer.
- **It has to fit inside a 60-second function limit.** I had to split work into separate stages to stay within it, but runs still time out intermittently.
- **Runs aren't durable.** You can't start a run, leave and come back to a finished result. Closing the tab loses everything.
- **I don’t control the model.** It uses whichever AI resource the user's Retool instance has connected: one model, chosen by instance settings, with no fallback if that provider is down.
- **It's limited to Retool MCP for building the app.** I'd rather use the Retool CLI, but a Retool web app has no way to run it.

This repo rebuilds the core of that app on Vercel:

- **Workflow** makes the run durable. Each step's result is saved, so a timeout, deploy or closed tab doesn't lose work, and the run pauses for the rep's pick without using compute.
- **Vercel Sandbox** gives me a VM where a coding agent can run the Retool CLI.
- **AI Gateway** lets me choose the models and their fallback order, which model answered, and what each call cost.
- **AI SDK** returns structured, typed output from every model call.
- **Next.js 16 Cache Components** serves finished runs from cache, so they load fast and skip a call to the database.

**Live demo:** https://gtm-research-agent-pi.vercel.app
Try any real company, for example Figma, Sweetgreen or Target.

> **Note on the generated Retool apps:** they're published to my personal Retool org, so only I can open them. You can run the whole flow and get the app's link, but opening it asks for a Retool login. Screenshots of a built app are below, and I'm happy to walk through any app live.

## What this demo includes

This isn't a one-for-one rebuild. The internal version of this app at Retool gets most of its context from sources I can't bring into a public repo: Salesforce account and opportunity history, support tickets, Gong calls, and a database of real use cases Retool customers run in production. It also scores the account against 6 internal enterprise value pillars. This demo uses web research only and fills out a Graylock Value Pyramid (a GTM framework designed to help teams connect their product to executive-level priorities) without the pillars.

| | Internal app | This demo |
|---|---|---|
| Web research | ✓ | ✓ (Tavily) |
| CRM, support tickets, call recordings | ✓ | Left out |
| Production use-case library | ✓ | Left out |
| Value pyramid and use cases | ✓ (plus value pillars) | ✓ (pyramid only) |
| Builds the app in Retool | ✓ (Retool MCP) | ✓ (Retool CLI, run by a coding agent in Vercel Sandbox) |

Vercel runs the AI workflow, the model routing, the isolated build sandbox and the UI. Three things stay outside Vercel:

- **Retool**, where the built apps live.
- **Postgres (Neon)**, standing in for the team's existing database.
- **Tavily**, the web search API.

## How it works

```mermaid
flowchart LR
  A[Rep types a company] --> B[Search the web<br/>Tavily API]
  B --> C[Value pyramid<br/>1 model call]
  C --> D[4 use cases<br/>1 model call]
  D --> E{Rep picks use case<br/>run pauses up to 7 days}
  E --> F[Vercel Sandbox<br/>coding agent builds the app<br/>with the Retool CLI]
  F --> G[Published Retool app]
```

1. **Research:** Tavily API searches the web about the company.
2. **Value pyramid:** Using this research, one model call fills the four layers of a Greylock-style value pyramid: corporate objectives, strategies, initiatives, and four critical capabilities. Each item cites the sources it's based on.
3. **Use cases:** one model call proposes 4 internal tool ideas.
4. **Pick:** the run pauses until the rep selects a use case.
5. **Build:** a coding agent in a Vercel Sandbox generates the app with the Retool CLI and publishes it from the command line.

The run page streams each step live, with which model answered, how long it took and what it cost. Every run has its own URL, so you can close the tab and come back.

<!-- TODO: screenshot of a run page and of a built Retool app -->

## How Vercel is used

**Workflows**
- The whole run is one workflow. Each step's result is saved. A crash, a deploy or a closed tab doesn't lose the run, it resumes from the last finished step.
- The pause for the rep's pick is a hook. The run uses no compute while it waits, for up to 7 days.
- While the coding agent builds, the workflow checks on it every 15 seconds and sleeps in between, instead of holding a function open for minutes.

**AI Gateway**
- The fallback order is saved as an env var `MODEL_CHAIN`. The default is Claude Sonnet 5.5, then Gemini 3.5 Flash, then GPT-5.4 mini. Each is from a different provider, so an outage from one provider doesn't take down the chain.
- Each response outputs which model answered, which models failed, and what the call cost.
- The coding agent in the Sandbox also calls Claude Sonnet 5.5 through AI Gateway.

**AI SDK**
-Each call uses `generateText` with structured output. A Zod schema defines what the model will return, validates the output, and gives the code types (so TypeScript knows the shape of `useCases`).
- The SDK's own retries are off. The Workflow step is the only retry layer, so one failing call can't quietly turn into multiple.

**Vercel Sandbox**
- Running code an LLM wrote needs a box that can be thrown away.
- Claude Code runs in a VM started from a snapshot that has the [Retool CLI](https://docs.retool.com/build/apps/guides/create/cli) preinstalled. It writes the app, and the CLI checks, pushes and publishes it to my Retool org.
- The sandbox uses managed AI Gateway credentials, so there's no API key inside the VM.
- The sandbox is thrown away after every build.

**Next.js 16 with Cache Components**
- Every page is a static shell that's served right away, with the parts that change streamed in.
- A finished run can never change, so its page is rendered on the first visit and then served from cache (`cacheLife("max")`). Nothing ever needs clearing.
- A live run, and the recent-runs list on the home page, are read on each request.

## Failure handling and cost

- **A model fails:** AI Gateway tries other providers for the same model, then the next model in the chain. The run page shows "Fell back from …".
- **A step fails:** Workflow retries it.
- **The Retool build fails:** the rep gets a placeholder link and the reason.
- **Saving to Postgres fails:** the run carries on, because the rep is watching the live result.
- **The search finds little about the company:** the page shows a warning when Tavily's average match score is below 0.5.

Model spend per run, with Sonnet as the primary, is about $0.05 for research and about $0.15 for the coding agent, so about $0.20 per built app. That doesn't include Tavily or Sandbox time.

## How I validated the AI

`npm run eval` runs a fixed set of 6 inputs:
- 4 real companies, one of them with a vague and ambiguous name (Mercury)
- 1 made-up company whose name is close to real ones
- 1 gibberish string

Each input runs through every model in the fallback chain to ensure the fallback's output is good too. A separate grader model (`openai/gpt-5.5`) answers pass/fail questions about each use case: is it specific, tied to its capability, buildable as an internal tool, and distinct from the others?

In the latest run ([evals/results.md](evals/results.md)), the use cases that passed all four questions were 15/16 for Sonnet, 14/16 for Gemini and 12/16 for GPT-5.4 mini. Results move a little between runs because the outputs are regenerated each time.

The made-up company is a known gap: all three models presented facts about a similarly named real company as if they applied to it. Tavily's match score does separate real companies (score averages of 0.67–0.72) from the fake inputs (0.24–0.39), so the app displays a warning banner when the score is below 0.5.

For the generated Retool apps, `retool push` runs Retool's own checks and refuses an app that fails them.

## Known limitations and next steps

- **Generated Retool apps live in my personal Retool org**, so only I can open them. In production they'd go to the company's Retool org, where reps already have access.
- **No auth or rate limit.** Anyone with the link can start runs that spend model credit.
- **The sandbox's network is open.** There's no key in it to steal and it's thrown away after each build, but the next step is an allow list limited to AI Gateway, Retool and npm.
- **Cancel only works before the build starts.** Cancelling mid-build would skip the step that stops the sandbox, so the agent would keep spending until the sandbox times out.
- **One database for every environment.** Previews and production share one Neon database. For a real rollout I'd use a Neon branch per preview.

## Run it locally

You need a Vercel account, a Tavily API key, and a Retool org with an API token.

```bash
npm install
vercel link && vercel env pull .env.local   # Neon, AI Gateway and Sandbox credentials
npm run db:migrate                          # creates the tables
npm run sandbox:snapshot                    # builds the sandbox snapshot; save the printed SANDBOX_SNAPSHOT_ID
npm run dev
```

Environment variables:
- `DATABASE_URL`
- `TAVILY_API_KEY`
- `RETOOL_HOST` (e.g. `yourorg.retool.com`)
- `RETOOL_TOKEN` (needs the `react_apps:write` scope)
- `SANDBOX_SNAPSHOT_ID` (optional; without it, each build installs the tools itself, which is a little slower)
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
