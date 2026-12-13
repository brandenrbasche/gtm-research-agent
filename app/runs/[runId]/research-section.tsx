// Stage 1, Research: the sources, then the pyramid. While the research is
// running, a placeholder of the right shape holds the place of whichever
// part comes next, so the page doesn't jump when it arrives.

import { Skeleton } from "@/components/ui/skeleton";
import { PyramidView } from "./pyramid-view";
import type { RunState } from "./run-state";
import { Sources } from "./sources";

export function ResearchSection({ state }: { state: RunState }) {
  const researching = state.outcome === null && state.stage === "research";

  return (
    <section id="stage-research" className="flex scroll-mt-8 flex-col gap-8">
      {state.sources ? <Sources sources={state.sources} /> : researching && <SourcesSkeleton />}
      {state.pyramid ? (
        <PyramidView pyramid={state.pyramid} sources={state.sources ?? []} />
      ) : (
        researching && state.sources && <PyramidSkeleton />
      )}
    </section>
  );
}

function SourcesSkeleton() {
  return (
    <div className="flex h-8 items-center gap-2" aria-label="Searching the web">
      <Skeleton className="size-3.5" />
      <Skeleton className="h-4 w-24" />
    </div>
  );
}

function PyramidSkeleton() {
  return (
    <div className="flex animate-enter flex-col gap-3" aria-label="Building the value pyramid">
      <Skeleton className="h-6 w-32" />
      <div className="flex flex-col divide-y divide-line rounded-panel border border-line bg-surface">
        {["w-3/4", "w-2/3", "w-4/5", "w-3/5"].map((width) => (
          <div key={width} className="grid gap-3 p-4 sm:grid-cols-[8rem_1fr] sm:gap-6">
            <Skeleton className="h-4 w-20" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className={`h-4 ${width}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
