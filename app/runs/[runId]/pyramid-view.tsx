// Draws the Value Pyramid from the boardroom down: objectives, strategies,
// initiatives, then the four critical capabilities.
// Each item links to the web sources the model cited for it.

import type { Pyramid, PyramidItem } from "@/lib/pyramid";

const LAYERS: { key: keyof Pyramid; label: string }[] = [
  { key: "objectives", label: "Corporate objectives" },
  { key: "strategies", label: "Strategies" },
  { key: "initiatives", label: "Initiatives" },
  { key: "capabilities", label: "Critical capabilities" },
];

export function PyramidView({ pyramid }: { pyramid: Pyramid }) {
  return (
    <div className="mt-4 flex flex-col gap-5">
      {LAYERS.map((layer) => (
        <section key={layer.key}>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {layer.label}
          </h3>
          <ul className="flex flex-col gap-2">
            {pyramid[layer.key].map((item) => (
              <PyramidItemRow key={item.title} item={item} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function PyramidItemRow({ item }: { item: PyramidItem }) {
  return (
    <li className="text-sm">
      <span className="font-medium">{item.title}</span>
      <span className="text-zinc-600"> {item.detail}</span>
      {item.sourceUrls.map((url, index) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noreferrer"
          title={url}
          className="ml-1 text-xs text-zinc-500 underline"
        >
          [{index + 1}]
        </a>
      ))}
      {item.sourceUrls.length === 0 && (
        <span className="ml-1 text-xs text-zinc-400">(inferred)</span>
      )}
    </li>
  );
}
