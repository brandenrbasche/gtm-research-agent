// A small colored dot that shows a state at a glance. The meaning of each
// color is fixed here so it's the same everywhere in the app.

export type Tone = "good" | "warn" | "bad" | "idle";

const tones: Record<Tone, string> = {
  good: "bg-good", // finished successfully
  warn: "bg-warn", // waiting on a person
  bad: "bg-bad", // failed
  idle: "bg-ink-faint", // over, with nothing to show
};

export function StatusDot({ tone }: { tone: Tone }) {
  return <span aria-hidden className={`size-2 shrink-0 rounded-full ${tones[tone]}`} />;
}
