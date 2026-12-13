// The heading at the top of each section of a page, with an optional faint
// detail beside it (a count, the name of the picked use case).

export function SectionTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2">
      <h2 className="shrink-0 text-title font-semibold">{title}</h2>
      {detail && <span className="truncate text-ink-faint">{detail}</span>}
    </div>
  );
}
