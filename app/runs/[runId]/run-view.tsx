"use client";

// The run page's content, for a run that's live or one that's over.
//
// Decision: one component for both. A finished run is drawn from its saved
// row (passed in as `saved`); anything else follows the live stream. Both go
// through run-state.ts, so they look the same, and when a live run ends the
// page doesn't swap to a different component (no flash, no replayed
// animations). Rejected: separate live and saved views, which drifted apart.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Banner } from "@/components/ui/banner";
import { buttonStyles } from "@/components/ui/button";
import type { SavedRun } from "@/lib/research-runs";
import { averageSearchScore, WEAK_SEARCH_SCORE } from "@/lib/search-quality";
import { ActivityPanel } from "./activity-panel";
import { BuildSection } from "./build-section";
import { CancelButton } from "./cancel-button";
import { ResearchSection } from "./research-section";
import { RunHeader } from "./run-header";
import { stateFromEvents, stateFromSaved } from "./run-state";
import { UseCaseList, UseCaseListSkeleton } from "./use-case-list";
import { useRunEvents } from "./use-run-events";

export function RunView({ runId, saved }: { runId: string; saved: SavedRun | null }) {
  const router = useRouter();
  const live = useRunEvents(runId, saved === null);
  // Decision: draw from the stream's events only while there's no saved row
  // yet, or when the events include the run's ending. Next.js keeps a page in
  // memory when you navigate away (Cache Components) and stops its stream; if
  // the run finishes meanwhile, the page comes back with events that stop
  // partway and would show a spinner forever. The saved row is complete.
  // Rejected: clearing the events whenever the page is hidden, which would
  // also clear them at a run's normal end and make the page jump.
  // Doc: node_modules/next/dist/docs/app/guides/preserving-ui-state.md
  const following = saved === null || live.endStatus !== null;
  const state = following ? stateFromEvents(live.events, live.endStatus) : stateFromSaved(saved);

  // The saved row changes at the pick and when the run ends. Refresh the
  // server-rendered parts of the page then, so the sidebar's list catches up.
  const picked = state.pickedIndex !== null;
  const over = state.outcome !== null;
  useEffect(() => {
    if (following && (picked || over)) router.refresh();
  }, [following, picked, over, router]);

  // When a live run reaches a new stage, bring that stage into view.
  useEffect(() => {
    if (!following) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById(`stage-${state.stage}`)
      ?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }, [following, state.stage]);

  if (live.missing) return <MissingRun reason={live.missing} />;

  // Only before the build: the cancel route refuses after the pick (see there why).
  const canCancel = following && state.outcome === null && state.pickedIndex === null;
  const proposing = state.outcome === null && state.stage === "research" && state.pyramid !== null;
  const searchScore = state.sources ? averageSearchScore(state.sources) : null;

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <div className="min-w-0 flex-1 px-6 py-8 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-8">
          <RunHeader state={state} action={canCancel && <CancelButton runId={runId} />} />
          {searchScore !== null && searchScore < WEAK_SEARCH_SCORE && (
            <Banner tone="warn" title="Little was found about this company">
              The web results{state.companyName && ` for “${state.companyName}”`} don’t match it well, so the
              research below may describe a different company with a similar name. Check the sources before using it.
            </Banner>
          )}
          <ResearchSection state={state} />
          {state.useCases ? (
            <UseCaseList
              runId={runId}
              useCases={state.useCases}
              pickedIndex={state.pickedIndex}
              runOver={state.outcome !== null}
            />
          ) : (
            proposing && <UseCaseListSkeleton />
          )}
          <BuildSection state={state} />
        </div>
      </div>
      <ActivityPanel runId={runId} state={state} live={following} />
    </div>
  );
}

function MissingRun({ reason }: { reason: "not-found" | "expired" }) {
  return (
    <div className="flex min-h-full animate-enter flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-title font-semibold">{reason === "not-found" ? "Run not found" : "This run has expired"}</h1>
      <p className="max-w-sm text-ink-soft">
        {reason === "not-found"
          ? "Check the link, or start new research."
          : "Its live data is gone and it was never saved."}
      </p>
      <Link href="/" className={buttonStyles("secondary")}>
        New research
      </Link>
    </div>
  );
}
