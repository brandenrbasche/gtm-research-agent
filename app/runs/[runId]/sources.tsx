"use client";

// The web pages the research used, numbered so the pyramid's citations
// ([3]) point at them. Collapsed by default: the rep reads the pyramid, and
// opens the sources to check a claim.

import { useState } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";
import type { Source } from "@/lib/progress-events";

export function Sources({ sources }: { sources: Source[] }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex animate-enter flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="-mx-2 flex h-8 items-center gap-2 self-start rounded-control px-2 transition-colors duration-150 hover:bg-raised"
      >
        <ChevronRightIcon
          className={`size-3.5 text-ink-faint transition-transform duration-200 ease-out ${open ? "rotate-90" : ""}`}
        />
        <span className="text-title font-semibold">Sources</span>
        <span className="text-ink-faint">{sources.length}</span>
      </button>

      {/* Animates open and closed: the grid row grows from 0 to the list's height. */}
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <ol className="flex flex-col rounded-panel border border-line bg-surface py-1">
            {sources.length === 0 && <li className="flex h-8 items-center px-4 text-ink-faint">No pages found</li>}
            {sources.map((source, index) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  tabIndex={open ? 0 : -1}
                  className="flex h-8 items-center gap-3 px-4 transition-colors duration-150 hover:bg-raised"
                >
                  <span className="w-6 shrink-0 text-right text-caption text-ink-faint tabular-nums">{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-ink-soft">{source.title}</span>
                  <span className="shrink-0 text-caption text-ink-faint">{new URL(source.url).hostname}</span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
