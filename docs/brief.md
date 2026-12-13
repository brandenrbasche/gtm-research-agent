# Project Brief: GTM Account Research Agent on Vercel

## Background

At Retool, I built an internal agent that helps BDRs and AEs prepare high-quality Retool demo apps for a given account. It researches the company, suggests internal-tool use cases, and builds a demo app for the use case a seller picks. This project rebuilds a smaller version of it on Vercel. Everything in this repo is made up. No internal code or content is used.

## The problem

The existing internal application works, but there are issues with how it runs:

- **It has 60-second function limit.**
- **Account research and use case generation takes about 90 seconds**
- **Model routing is hardcoded.**

## Where Vercel fits

With this version, Vercel replaces the agent's runtime and model routing.

- **Workflows:** runs the agent as durable background steps, pauses for the seller's pick, and resumes after a crash, deploy, or redirect.
- **AI Gateway:** every model call, with fallback order as configuration and model and cost per request.
- **AI SDK:** structured outputs, checked against a schema, on every model call.
- **Sandbox:** an isolated microVM where a coding agent writes and publishes the demo app with the Retool CLI.
- **Fluid Compute and Next.js:** the runtime and a thin UI.

## How the agent works

1. **Research:** web search (Tavily)
2. **Value pyramid:** one model call fills four layers of a Graylock Value Pyramid (corporate objectives, strategy, initiatives, and four critical capabilities).
3. **Use cases:** outputs four internal-tool use cases from the pyramid, one for each critical capability.
4. **Pick:** the run pauses until the seller chooses one.
5. **Provision:** a coding agent builds the demo app with the Retool CLI inside a Vercel Sandbox.


## Demo scope

**Building:** research on any real company the rep types in (no canned accounts or CRM data), saved results in Postgres, a run page with its own URL, a run view with steps, model, timing, and cost, and a mock provisioning path as a fallback.

**Leaving out:** internal call recordings, support tickets, product usage data, value-pillar scoring, slide decks, and auth.

**The demo needs to show:**
- A provider failure falls over to another model with no code change.
- An interrupted run resumes from its last finished step.
- A deploy or a closed tab mid-run doesn't lose the run.
- The seller sees a first result in under 10 seconds.

## Ground rules

- Small, readable files. I need to be able to explain every one.
- Comment deliberate choices, including what I decided against.
- Check current Vercel docs before using any Vercel API.
- No secrets in code.
- One short branch per piece of work, merged to `main` through a pull request.
