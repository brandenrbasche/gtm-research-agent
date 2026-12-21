// "Under the hood": what each Vercel product did for this run, for a reviewer
// who wants to see how it works. Collapsed by default, so it stays out of the
// rep's way.
//
// Decision: the numbers come from this run, and only when the run recorded
// them. How a product works in general is worded that way, never as something
// that happened here. The step-by-step detail stays in the activity panel.

import { Disclosure } from "@/components/ui/disclosure";
import { ArrowUpRightIcon } from "@/components/ui/icons";
import type { EvalScore } from "@/lib/eval-summary";
import { codeUrl } from "@/lib/repo";
import { formatCost, formatMs, type RunState } from "./run-state";

type Row = {
  title: string;
  fact: string | null; // what happened in this run; null if there's nothing recorded
  how: string;
  link: { label: string; path: string };
};

export function UnderTheHood({ state, evals }: { state: RunState; evals: EvalScore[] }) {
  const rows: Row[] = [
    {
      title: "Workflow",
      fact: workflowFact(state),
      how: "Each finished step is saved. After a crash or a deploy, the run picks up from the last one. While it waits for a pick, it uses no compute.",
      link: { label: "The workflow", path: "workflows/research-account.ts" },
    },
    {
      title: "AI Gateway",
      fact: gatewayFact(state),
      how: "If a model fails, the Gateway tries the next one in the chain. The coding agent goes through it too.",
      link: { label: "The model chain", path: "lib/models.ts" },
    },
    {
      title: "Sandbox",
      fact: sandboxFact(state),
      how: "Code written by an AI runs in a throwaway VM, away from the app. The VM never holds an AI key.",
      link: { label: "The sandbox code", path: "lib/retool-sandbox.ts" },
    },
    {
      title: "Cache Components",
      fact: null,
      how: "A live run streams into a static shell. Once it’s over, its page is cached on the first visit, so later visits skip the database.",
      link: { label: "This page", path: "app/runs/%5BrunId%5D/page.tsx" },
    },
    {
      title: "Evals",
      fact: `Use cases that passed all four checks: ${evals.map(evalLabel).join(", ")}.`,
      how: "Every model in the chain answers the same test set, and a separate model grades it. These scores are for the app, not this run.",
      link: { label: "Full results, failures included", path: "evals/results.md" },
    },
  ];

  return (
    <Disclosure title="Under the hood" detail="How Vercel ran this">
      <dl className="flex flex-col divide-y divide-line rounded-panel border border-line bg-surface">
        {rows.map((row) => (
          <div key={row.title} className="grid gap-1 p-4 sm:grid-cols-[8rem_1fr] sm:gap-6">
            <dt className="font-medium">{row.title}</dt>
            <dd className="flex flex-col items-start gap-1">
              {row.fact && <p>{row.fact}</p>}
              <p className="text-ink-soft">{row.how}</p>
              <a
                href={codeUrl(row.link.path)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-caption text-ink-faint transition-colors duration-150 hover:text-ink"
              >
                {row.link.label}
                <ArrowUpRightIcon className="size-3" />
              </a>
            </dd>
          </div>
        ))}
      </dl>
    </Disclosure>
  );
}

// "9 steps finished, none retried."
function workflowFact(state: RunState) {
  const finished = state.activity.filter((row) => row.status === "finished").length;
  if (finished === 0) return null;

  const retries = state.activity.reduce((sum, row) => sum + Math.max(0, row.attempt - 1), 0);
  return `${count(finished, "step")} finished, ${retries === 0 ? "none retried" : count(retries, "retry", "retries")}.`;
}

// "$0.289 so far. Answered by claude-sonnet-5.5, with no fallbacks."
function gatewayFact(state: RunState) {
  const calls = state.activity.flatMap((row) => row.modelCall ?? []);
  if (calls.length === 0) return null;

  const cost = calls.reduce((sum, call) => sum + call.cost, 0);
  const models = [...new Set(calls.map((call) => shortModel(call.model)))].join(" and ");
  const failed = [...new Set(calls.flatMap((call) => call.failedModels.map(shortModel)))].join(" and ");
  const total = state.outcome === null ? `${formatCost(cost)} so far` : `${formatCost(cost)} in total`;
  return `${total}. Answered by ${models}, ${failed ? `after ${failed} failed` : "with no fallbacks"}.`;
}

// "The coding agent built the app in 1m 21s. The screenshot took 8.9s and is…"
function sandboxFact(state: RunState) {
  const finishedMs = (step: string) =>
    state.activity.find((row) => row.step === step && row.status === "finished")?.ms;

  const agentMs = finishedMs("codingAgent");
  if (agentMs === undefined) return null;

  const screenshotMs = finishedMs("captureScreenshot");
  const screenshot = screenshotMs === undefined ? "" : ` The screenshot took ${formatMs(screenshotMs)} and is stored in Vercel Blob.`;
  return `The coding agent built the app in ${formatMs(agentMs)}.${screenshot}`;
}

function evalLabel({ model, passed, total }: EvalScore) {
  return `${shortModel(model)} ${passed}/${total}`;
}

// "anthropic/claude-sonnet-5.5" -> "claude-sonnet-5.5"
function shortModel(model: string) {
  return model.split("/").pop() ?? model;
}

function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
