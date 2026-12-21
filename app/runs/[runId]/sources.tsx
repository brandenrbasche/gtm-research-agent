// The web pages the research used, numbered so the pyramid's citations
// ([3]) point at them. Collapsed by default: the rep reads the pyramid, and
// opens the sources to check a claim.

import { Disclosure } from "@/components/ui/disclosure";
import type { Source } from "@/lib/progress-events";

export function Sources({ sources }: { sources: Source[] }) {
  return (
    <Disclosure title="Sources" detail={sources.length}>
      <ol className="flex flex-col rounded-panel border border-line bg-surface py-1">
        {sources.length === 0 && <li className="flex h-8 items-center px-4 text-ink-faint">No pages found</li>}
        {sources.map((source, index) => (
          <li key={source.url}>
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="flex h-8 items-center gap-3 px-4 transition-colors duration-150 hover:bg-raised"
            >
              <span className="w-6 shrink-0 text-right text-caption text-ink-faint tabular-nums">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate text-ink-soft">{source.title}</span>
              <span className="shrink-0 text-caption text-ink-faint">{new URL(source.url).hostname}</span>
            </a>
          </li>
        ))}
      </ol>
    </Disclosure>
  );
}
