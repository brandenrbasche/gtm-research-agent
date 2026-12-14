# Retool GTM Demo App Generator

This application is based off of a real internal application I built at Retool that enables less-technical BDRs and AEs to quickly generate high-quality Retool demo applications to their prospects. While the current internal version is working in production today, its architecture runs into a few technical hurdles:

- Company research and demo app generation is slow (company research alone takes around 90 seconds)
- It intermittently runs into timeouts
- There's no way to start a run, leave, then come back to a finished result. Closing the tab mid-run loses all progress.
- Lack of control of AI provider that builds the Retool app (the model it uses depends on whichever AI resource the user has connected in Retool)
- Limited to using Retool MCP for app generation (end goal would be to use Retool CLI but there's no native way to call Retool CLI from a Retool web app).


These hurdles led me to choose this use case for re-building in Vercel, and the Vercel stack directly addresses these hurdles mentioned above:
- Using Vercel Workflow to [insert reason here]
- Using Vercel Sandbox to spin up infrastructure and leverage Retool CLI 
- AI Gateway controls AI model, set fallback models, and have visibility into AI spend.
- Fluid Compute controls model spend by automating pausing in the Workflow
- Next.js Caching enables faster load times and limits calls to the database
- [insert other vercel stacks and reasons here...]



**Live demo:** https://gtm-research-agent-pi.vercel.app
Try any real company (for example: Figma, Sweetgreen, Target).

> **Note on the generated Retool apps:** apps are built and published in my personal Retool org, so only I can open them. You can run the whole flow and see the app's link, but opening it asks for a Retool login. Screenshots of a built app are below, and I'm happy to walk through any app live.

## Why this exists

A demo lands better when the prospect sees an internal tool built around *their* business. The hard part for a seller is knowing which app to build. This agent is an inspiration machine: it reads up on the account, ties what it finds to the company's goals, and suggests use cases the prospect is likely to care about. Then it builds a demo app the rep picks, all in one flow.

The internal, production Retool app pulls from:

- **The open web:** company research.
- **Salesforce:** account and opportunity history.
- **Support tickets and Gong calls:** what the customer has actually said.
- **A database of use cases Retool customers run in production:** grounds the suggestions in things that already work.

It fills out a value pyramid and 6 internally-defined enterprise value pillars, then provisions the chosen use case with the Retool MCP server. Research alone (before the app is built) takes about 90 seconds, and Retool MCP's app generation takes even longer. The model it uses is also dependent on the AI resource the user's Retool instance prefers. That means we rely on only one model per instance, chosen by instance settings rather than by the app, and there's no fallback if that model's provider is down (unless configured in Retool settings).

This repo rebuilds the slice of it that proves the hard parts on Vercel: a long-running, multi-step AI run that survives failures, pauses for a human, and ends by building real software in an isolated sandbox. That isn't a one-for-one comparison, because the internal version pulls from unique internal sources such as Salesforce, Gong, and customer support tickets to maximize context about their business and use cases. The internal version also pulls from a managed database of real, recorded use cases that Retool customers use in production to help inform what the generated use cases could look like.


### What this demo includes, and what stays outside Vercel

| | Retool Internal version | This demo |
|---|---|---|
| Web research | ✓ | ✓ (Tavily) |
| CRM, support tickets, call recordings | ✓ | Left out |
| Internal production use-case library | ✓ | Left out |
| Value pyramid + use cases | ✓ (+ value pillars) | ✓ (Value pyramid only) |
| Builds the demo app in Retool | ✓ (Retool MCP) | ✓ (Retool CLI, run by a coding agent in Vercel Sandbox) |

**Stays outside Vercel:**
- **Retool:** where the outputted apps live.
- **Postgres (Neon):** stands in for the team's existing database.
- **Tavily:** web search API.

Vercel runs the AI workflow, the model routing, the isolated build environment, and the UI.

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

1. **Research:** a web search for the company. Results show in about 1.5 seconds.
2. **Value pyramid:** one model call fills four layers of a Graylock Value Pyramid: corporate objectives, strategy, initiatives, and four critical capabilities. Every item cites a source.
3. **Use cases:** one model call proposes an internal tool for each capability.
4. **Pick:** the run pauses until the rep chooses one. Steps 1–3 take about 25 seconds.
5. **Build:** a coding agent in a Vercel Sandbox writes the app with the Retool CLI and publishes it. That takes about 2–3 minutes.

The run page streams each step live: which model answered, how long it took, and what it cost. Every run gets its own URL, so you can close the tab and come back.

<!-- TODO: screenshot of a run page and of a built Retool app -->

## Why each Vercel product

**Workflow (durable execution):**
- The whole run is one workflow. Each step's result is saved.
- A crash, a deploy or a closed tab doesn't lose the run. It resumes from the last finished step.
- The pause for the rep's pick is a hook. The run uses no compute while it waits.
- While the coding agent builds, the workflow checks on it every 15 seconds and sleeps in between, instead of holding a function open for minutes.

**AI Gateway:**
- The AI model fallback order is one env var (`MODEL_CHAIN`). The default is Claude Sonnet 5.5, then Gemini 3.5 Flash, then GPT-5.4 mini. I chose different providers at each step so one provider outage doesn't take down the whole chain.
- Each response outputs which model answered, if it failed, and what it cost.

**AI SDK:**
- Each call uses `generateText` with structured output checked against a Zod schema defining what the model will return, validates the output, and gives the code types (so TypeScript knows the shape of `useCases`).
- SDK retries are off on purpose: the Workflow step is the only retry layer, so one failure can't turn into 9 hidden calls.

**Vercel Sandbox.**
- Running LLM-generated code needs a box we can throw away.
- Claude Code runs inside a VM, started from a snapshot with the Retool CLI (https://docs.retool.com/build/apps/guides/create/cli) preinstalled.
- It writes the app, passes Retool's checks and publishes to my Retool instance from the command line.
- The sandbox gets managed AI Gateway credentials, so no API key is ever inside the VM.
- It's discarded after every build. If the build fails for good, the rep gets a placeholder link and the reason.

**Next.js 16 with Cache Components:**
The workflow runs can't ever be edited, so I cache them. If something can still change, it isn't cached.

| Page | What happens |
|---|---|
| Home | Static shell from the build. The recent-runs list is read per request and streamed in. |
| Run page (live) | Static shell. Progress streams from the workflow as each step finishes. |
| Run page (finished) | Rendered on the first visit, then served from cache (`cacheLife("max")`). A finished run never changes, so nothing needs clearing. |


## Failure handling and cost

- **When a model fails:** AI Gateway first tries other providers for the same model, then the next model in the chain. The page shows "Fell back from …".
- **When a step fails:** Workflow retries it.
- **When a Retool build fails:** the rep gets a placeholder link plus the reason.
- **When saving to Postgres fails:** the run carries on, because the rep is watching the live result.
- **When the Tavily search returns little about the company:** a warning banner appears when Tavily's average match score is below 0.5.

**What a run costs** (model spend only, Sonnet primary):
- About $0.05 to research a company.
- About $0.15 for the coding agent.
- About $0.20 per built app. Tavily and Sandbox time are not included.

## How I validated the AI

`npm run eval` runs a fixed set of 6 inputs:
- 4 real companies, one with an ambiguous/vague name (Mercury)
- 1 made-up company with a name close to real ones
- 1 gibberish string

It runs each input through **every model in the fallback chain** to ensure the fallback model's output is good too. A separate grader model (`openai/gpt-5.5`) answers pass/fail questions for each use case: is it specific, tied to its capability, buildable as an internal tool, and distinct? Code checks how much of the pyramid cites a real source, plus time and cost.

Latest run ([evals/results.md](evals/results.md)): use cases passing all four questions were Sonnet 15/16, Gemini 14/16 and GPT-5.4 mini 12/16. Results move a little between runs because outputs are regenerated each time.

Tavily's match score separates real companies (with average scores 0.67–0.72) from fake ones (0.24–0.39), so the app now warns the rep below 0.5.

For the Retool apps: Retool's own checks must pass before publishing.

## Known limitations and next steps

- **Built apps live in my personal Retool org**, so only I can open them. In production they'd go to the company's Retool org, where reps already have access.
- **No auth or rate limit.** Anyone with the link to this application can start runs that spend model credit. 
- **The sandbox's network is open.** Managed credentials mean there's no key to steal, and the VM is discarded. Next step: an allow list limited to AI Gateway, Retool and npm.
- **"Cancel" only works before the Retool build step.** Stopping mid-build would need the sandbox cleanup to run on cancel.
- **One database for every environment.** Previews and production share the same Neon db. For a real rollout, I would use a Neon branch per preview.

## Run it locally

You need a Vercel account, a Tavily API key, and a Retool org with an API token.

```bash
npm install
vercel link && vercel env pull .env.local   # Neon, AI Gateway and Sandbox credentials
npm run db:migrate                          # creates the tables
npm run sandbox:snapshot                    # builds the sandbox snapshot; set SANDBOX_SNAPSHOT_ID
npm run dev
```

Environment variables:
- `DATABASE_URL`
- `TAVILY_API_KEY`
- `RETOOL_HOST` (e.g. `yourorg.retool.com`)
- `RETOOL_TOKEN` (needs the `react_apps:write` scope)
- `SANDBOX_SNAPSHOT_ID`
- `AI_GATEWAY_API_KEY` (local only; on Vercel it uses OIDC)
- `MODEL_CHAIN` (optional)

## Codebase

```
app/            pages and API routes (start a run, stream progress, pick, cancel)
workflows/      the durable run: research-account.ts orchestrates, steps/ does the work
lib/            model calls, search, database, sandbox helpers
prompts/        every prompt the app sends
evals/          the test set, rubric and latest results
db/schema.sql   the two tables
```
