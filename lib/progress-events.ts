// The shape of every line the run page receives from the stream route.
// Types only: this file is imported by both the server and the browser.

// Written by a step into the run's durable stream.
// One write = one chunk = one position, which is what `startIndex` counts
// when the browser reconnects.
export type StepEvent = {
  type: "step";
  step: string; // the step function's name, e.g. "loadAccount"
  status: "started" | "finished";
  ms?: number; // how long the step took; only on "finished"
  // What the step found, for the rep to see. Each step that has something to
  // show adds its own named field here, so the page knows how to draw it.
  sources?: Source[]; // from searchWeb
};

export type Source = {
  title: string;
  url: string;
};

// Added by the stream route after the durable stream closes, so the browser
// can tell "the run is over" apart from "the connection dropped".
// It is NOT stored in the run, so it does not count toward `startIndex`.
export type RunEndedEvent = {
  type: "run-ended";
  status: string; // the run's final status: "completed", "failed" or "cancelled"
};

export type StreamLine = StepEvent | RunEndedEvent;
