// The shape of every line the run page receives from the stream route.
// Types only: this file is imported by both the server and the browser.

import type { Pyramid } from "./pyramid";
import type { UseCase } from "./use-cases";

// Written by a step into the run's durable stream.
// One write = one chunk = one position, which is what `startIndex` counts
// when the browser reconnects.
export type StepEvent = {
  type: "step";
  step: string; // the step function's name, e.g. "searchWeb"
  // "progress" is a heartbeat from a long step (the coding agent): the step is
  // still running, and `note` says how it's going. It is not a new attempt.
  status: "started" | "progress" | "finished";
  ms?: number; // how long the step took; only on "finished"
  note?: string; // on "progress", e.g. "still building · 2m 15s"
  companyName?: string; // on searchWeb's start, so the page has a title before anything is saved
  // What the step found, for the rep to see. Each step that has something to
  // show adds its own named field here, so the page knows how to draw it.
  sources?: Source[]; // from searchWeb
  pyramid?: Pyramid; // from buildPyramid
  useCases?: UseCase[]; // from proposeUseCases
  pickedUseCaseIndex?: number; // from startSandbox's start: which use case the rep chose
  app?: ProvisionedApp; // from publishRetoolApp, or mockAppFallback if the real build failed
  modelCall?: ModelCallInfo; // on any step that called a model
};

export type Source = {
  title: string;
  url: string;
  score?: number; // Tavily's 0-1 match score; missing on runs saved before it was kept
};

// The demo app built for the picked use case.
export type ProvisionedApp = {
  url: string;
  mode: "mock" | "retool"; // "mock" only when the real Retool build failed
  fallbackReason?: string; // why the real build failed, when mode is "mock"
};

// What AI Gateway told us about one model call.
export type ModelCallInfo = {
  model: string; // the model that actually answered
  provider: string; // the provider that served it, e.g. "anthropic" or "bedrock"
  cost: number; // US dollars, as reported by AI Gateway
  ms: number; // how long the model call took
  failedModels: string[]; // models tried first that failed; empty if the primary answered
};

// Added by the stream route after the durable stream closes, so the browser
// can tell "the run is over" apart from "the connection dropped".
// It is NOT stored in the run, so it does not count toward `startIndex`.
export type RunEndedEvent = {
  type: "run-ended";
  status: string; // the run's final status: "completed", "failed" or "cancelled"
};

export type StreamLine = StepEvent | RunEndedEvent;
