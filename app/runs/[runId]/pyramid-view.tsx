// The Value Pyramid, from the boardroom down: objectives, strategies,
// initiatives, then the four critical capabilities. Each item cites the
// numbered sources it came from; an item with none is marked as inferred.

import { SectionTitle } from "@/components/ui/section-title";
import type { Source } from "@/lib/progress-events";
import type { Pyramid, PyramidItem } from "@/lib/pyramid";

const LAYERS: { key: keyof Pyramid; label: string }[] = [
  { key: "objectives", label: "Objectives" },
  { key: "strategies", label: "Strategies" },
  { key: "initiatives", label: "Initiatives" },
  { key: "capabilities", label: "Capabilities" },
];

export function PyramidView({ pyramid, sources }: { pyramid: Pyramid; sources: Source[] }) {
  // A source's number is its position in the Sources list.
  const numbers = new Map(sources.map((source, index) => [source.url, index + 1]));

  return (
    <div className="flex animate-enter flex-col gap-3">
      <SectionTitle title="Value pyramid" />
      <div className="flex flex-col divide-y divide-line rounded-panel border border-line bg-surface">
        {LAYERS.map((layer, index) => (
          <section
            key={layer.key}
            className="grid animate-enter gap-3 p-4 sm:grid-cols-[8rem_1fr] sm:gap-6"
            style={{ animationDelay: `${index * 60}ms` }}
          >
            <h3 className="text-caption leading-5 font-medium text-ink-faint">{layer.label}</h3>
            <ul className="flex flex-col gap-3">
              {pyramid[layer.key].map((item) => (
                <PyramidItemRow key={item.title} item={item} numbers={numbers} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function PyramidItemRow({ item, numbers }: { item: PyramidItem; numbers: Map<string, number> }) {
  return (
    <li className="flex flex-col gap-1">
      <span className="font-medium">{item.title}</span>
      <span className="text-ink-soft">
        {item.detail}
        {item.sourceUrls.map((url) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noreferrer"
            title={url}
            className="ml-1 text-caption text-ink-faint tabular-nums transition-colors duration-150 hover:text-ink"
          >
            [{numbers.get(url)}]
          </a>
        ))}
        {item.sourceUrls.length === 0 && <span className="ml-1 text-caption text-ink-faint">Inferred</span>}
      </span>
    </li>
  );
}
