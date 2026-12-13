// A highlighted message the rep should read before acting on what's below
// it: a weak web search, a failed build.

type Tone = "warn" | "bad";

const tones: Record<Tone, string> = {
  warn: "border-warn/40 bg-warn/10",
  bad: "border-bad/40 bg-bad/10",
};

type Props = { tone: Tone; title: string; children: React.ReactNode; id?: string };

export function Banner({ tone, title, children, id }: Props) {
  return (
    <div id={id} role="status" className={`flex scroll-mt-8 animate-enter flex-col gap-1 rounded-panel border p-4 ${tones[tone]}`}>
      <p className="font-medium">{title}</p>
      <div className="text-ink-soft">{children}</div>
    </div>
  );
}
