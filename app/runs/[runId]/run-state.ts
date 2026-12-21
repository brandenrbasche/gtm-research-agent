// One shape for everything the run page draws, built from the live stream or
// the saved row, so a run looks the same live and after it's finished.
// Plain functions only: no fetching, no React.

import type { Tone } from "@/components/ui/status-dot";
import type { ModelCallInfo, ProvisionedApp, Source, StepEvent } from "@/lib/progress-events";
import type { Pyramid } from "@/lib/pyramid";
import type { SavedRun } from "@/lib/research-runs";
import type { UseCase } from "@/lib/use-cases";

// The four stages the rep sees. The workflow's steps map onto them.
export const STAGES = [
  { key: "research", label: "Research" },
  { key: "choose", label: "Choose" },
  { key: "build", label: "Build" },
  { key: "ready", label: "Ready" },
] as const;

export type Stage = (typeof STAGES)[number]["key"];

// What each step is called on the page.
export const STEP_LABELS: Record<string, string> = {
  searchWeb: "Web search",
  buildPyramid: "Value pyramid",
  proposeUseCases: "Use cases",
  startSandbox: "Start sandbox",
  createApp: "Create app",
  codingAgent: "Coding agent",
  captureScreenshot: "Screenshot",
  publishApp: "Publish",
  mockAppFallback: "Placeholder link",
};

// The steps of the Build stage, in order. The screenshot isn't one: the app is
// ready without it, so it only shows in the preview and the activity panel.
export const BUILD_STEPS = ["startSandbox", "createApp", "codingAgent", "publishApp"];

export type ActivityRow = {
  step: string;
  status: "running" | "finished" | "stopped"; // stopped: it never finished
  ms?: number;
  note?: string; // from a long step's progress events, e.g. "still building · 2m 15s"
  attempt: number; // more than 1 if Workflow retried the step
  modelCall?: ModelCallInfo;
};

// How the run ended; null while it's still going.
export type Outcome = "built" | "placeholder" | "expired" | "cancelled" | "failed" | null;

export type RunState = {
  companyName: string | null;
  sources: Source[] | null;
  pyramid: Pyramid | null;
  useCases: UseCase[] | null;
  pickedIndex: number | null;
  app: ProvisionedApp | null;
  screenshot: "none" | "loading" | { url: string }; // the picture of the built app
  activity: ActivityRow[]; // one row per step, in the order the steps started
  stage: Stage; // the furthest stage the run has reached
  outcome: Outcome;
};

// From the stream: replays the events in order. endStatus is the run's final
// status ("completed", "failed" or "cancelled"), or null while it's running.
export function stateFromEvents(events: StepEvent[], endStatus: string | null): RunState {
  const rows = new Map<string, ActivityRow>();
  const results: Omit<RunState, "screenshot" | "activity" | "stage" | "outcome"> = {
    companyName: null,
    sources: null,
    pyramid: null,
    useCases: null,
    pickedIndex: null,
    app: null,
  };
  let screenshotUrl: string | null = null;

  for (const event of events) {
    // The fallback starting means the build step that was running has failed.
    if (event.step === "mockAppFallback" && event.status === "started") {
      for (const row of rows.values()) if (row.status === "running") row.status = "stopped";
    }

    const row = rows.get(event.step) ?? { step: event.step, status: "running", attempt: 0 };
    if (event.status === "started") {
      row.attempt += 1;
      row.status = "running";
    }
    if (event.status === "progress") row.note = event.note;
    if (event.status === "finished") {
      row.status = "finished";
      row.ms = event.ms;
      row.modelCall = event.modelCall;
      row.note = undefined;
    }
    if (event.status === "failed") row.status = "stopped";
    rows.set(event.step, row);

    results.companyName = event.companyName ?? results.companyName;
    results.sources = event.sources ?? results.sources;
    results.pyramid = event.pyramid ?? results.pyramid;
    results.useCases = event.useCases ?? results.useCases;
    results.pickedIndex = event.pickedUseCaseIndex ?? results.pickedIndex;
    results.app = event.app ?? results.app;
    screenshotUrl = event.screenshotUrl ?? screenshotUrl;
  }

  const ended = endStatus !== null;
  // A step still "running" when the run is over never finished.
  const activity = [...rows.values()].map((row) =>
    ended && row.status === "running" ? { ...row, status: "stopped" as const } : row,
  );

  let screenshot: RunState["screenshot"] = "none";
  if (screenshotUrl) screenshot = { url: screenshotUrl };
  else if (activity.some((row) => row.step === "captureScreenshot" && row.status === "running")) screenshot = "loading";

  let outcome: Outcome = null;
  if (ended) {
    if (endStatus === "cancelled") outcome = "cancelled";
    else if (results.app) outcome = results.app.mode === "mock" ? "placeholder" : "built";
    else if (endStatus === "completed" && results.useCases && results.pickedIndex === null) outcome = "expired";
    else outcome = "failed";
  }

  return { ...results, screenshot, activity, stage: stageOf(results), outcome };
}

// From Postgres. Only for a run that is over: the page follows the stream for
// anything still going, including a run waiting for a pick.
export function stateFromSaved(run: SavedRun): RunState {
  const results = {
    companyName: run.companyName,
    sources: run.sources,
    pyramid: run.pyramid,
    useCases: run.useCases,
    pickedIndex: run.pickedIndex,
    app: run.app,
  };
  const activity: ActivityRow[] = run.steps.map((step) => ({
    step: step.step,
    status: "finished",
    ms: step.ms,
    attempt: step.attempt,
    modelCall: step.modelCall ?? undefined,
  }));
  const screenshot = run.app?.screenshotUrl ? { url: run.app.screenshotUrl } : "none";
  const outcome: Outcome =
    run.status === "expired" || run.status === "cancelled"
      ? run.status
      : run.app?.mode === "mock"
        ? "placeholder"
        : "built";

  return { ...results, screenshot, activity, stage: stageOf(results), outcome };
}

function stageOf(results: Pick<RunState, "useCases" | "pickedIndex" | "app">): Stage {
  if (results.app) return "ready";
  if (results.pickedIndex !== null) return "build";
  if (results.useCases) return "choose";
  return "research";
}

// The run's status in words, and the color of its dot.
export function runStatus(state: RunState): { label: string; tone: Tone } {
  switch (state.outcome) {
    case "built":
      return { label: "App ready", tone: "good" };
    case "placeholder":
      return { label: "Build failed", tone: "bad" };
    case "expired":
      return { label: "Expired before a pick", tone: "idle" };
    case "cancelled":
      return { label: "Cancelled", tone: "idle" };
    case "failed":
      return { label: "Failed", tone: "bad" };
  }
  switch (state.stage) {
    case "research":
      return { label: "Researching", tone: "live" };
    case "choose":
      return { label: "Waiting for your pick", tone: "warn" };
    case "build":
      return { label: "Building in Retool", tone: "live" };
    case "ready":
      return { label: "App ready", tone: "good" };
  }
}

export type StageState = "done" | "current" | "waiting" | "problem" | "upcoming";

// How each of the four stages is drawn in the stage bar.
export function stageStates(state: RunState): StageState[] {
  const current = STAGES.findIndex((stage) => stage.key === state.stage);

  return STAGES.map((stage, index) => {
    if (state.app?.mode === "retool") return "done";
    if (state.outcome === "placeholder") return index < 2 ? "done" : index === 2 ? "problem" : "upcoming";
    // Cancelled on purpose, so no red marker: the stage it stopped at stays unfilled.
    if (state.outcome === "cancelled") return index < current ? "done" : "upcoming";
    if (index < current) return "done";
    if (index > current) return "upcoming";
    if (state.outcome) return "problem"; // the run stopped at this stage
    return stage.key === "choose" ? "waiting" : "current";
  });
}

// "820ms", "15.8s", "2m 05s"
export function formatMs(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

// "$0.033"
export function formatCost(cost: number) {
  return `$${cost.toFixed(3)}`;
}
