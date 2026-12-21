"use client";

// Stage 2, Choose: the four proposed internal tools, one per critical
// capability. The rep selects a card, then confirms with the build button.
//
// Decision: select, then confirm. Rejected: building on the first click on a
// card, which is one click faster but easy to trigger by accident, and a build
// can't be taken back.

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/section-title";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/error-message";
import type { UseCase } from "@/lib/use-cases";

type Props = {
  runId: string;
  useCases: UseCase[];
  pickedIndex: number | null; // the pick the run received, from the stream; null until then
  runOver: boolean;
};

export function UseCaseList({ runId, useCases, pickedIndex, runOver }: Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [submittedIndex, setSubmittedIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The stream is the source of truth. submittedIndex only covers the moment
  // between a successful pick and the run reporting it back.
  const chosenIndex = pickedIndex ?? submittedIndex;
  const locked = chosenIndex !== null || runOver;
  const highlightedIndex = chosenIndex ?? selectedIndex;

  async function handleBuild() {
    if (selectedIndex === null) return;
    setSubmitting(true);
    setError(null);

    const response = await fetch(`/api/runs/${runId}/pick`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ useCaseIndex: selectedIndex }),
    });

    if (response.ok) {
      setSubmittedIndex(selectedIndex);
    } else {
      setError(await errorMessage(response, "Could not start the build"));
    }
    setSubmitting(false);
  }

  return (
    <section id="stage-choose" className="flex scroll-mt-8 animate-enter flex-col gap-3">
      <SectionTitle title="Use cases" />
      <p className="text-ink-soft">
        Each tool maps to one critical capability: the level of the pyramid where a tool helps day to day. Each one
        ties back to the goals above it.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {useCases.map((useCase, index) => (
          <li key={useCase.title} className="animate-enter" style={{ animationDelay: `${index * 60}ms` }}>
            {/* A button holds only inline elements, so the inner parts are
                <span className="block"> rather than headings and paragraphs. */}
            <button
              type="button"
              onClick={() => setSelectedIndex(index)}
              disabled={locked}
              aria-pressed={highlightedIndex === index}
              className={`flex h-full w-full flex-col gap-3 rounded-panel border p-4 text-left transition-[border-color,background-color,opacity] duration-200 ${
                highlightedIndex === index
                  ? "border-accent bg-raised"
                  : "border-line bg-surface enabled:hover:border-line-strong"
              } ${chosenIndex !== null && chosenIndex !== index ? "opacity-50" : ""}`}
            >
              {/* Use case N serves capability N, numbered the same as in the pyramid. */}
              <span className="block text-caption font-medium text-ink-soft">
                Capability {index + 1} · {useCase.capability}
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-title font-semibold">{useCase.title}</span>
                <span className="text-ink-soft">{useCase.whatItDoes}</span>
              </span>
              <span className="block text-ink-faint">
                <span className="font-medium text-ink-soft">Why it matters: </span>
                {useCase.whyItMatters}
              </span>
              <span className="mt-auto flex flex-col gap-2">
                <span className="block text-caption text-ink-faint">For {useCase.users}</span>
                <span className="flex flex-wrap gap-1">
                  {useCase.dataItUses.map((data) => (
                    <span key={data} className="rounded-control bg-raised px-2 text-caption leading-5 text-ink-soft">
                      {data}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {!locked && (
        <div className="flex items-center justify-end gap-3">
          {error && <p className="text-bad">{error}</p>}
          <Button onClick={handleBuild} loading={submitting} disabled={selectedIndex === null}>
            Build in Retool
          </Button>
        </div>
      )}
      {submittedIndex !== null && pickedIndex === null && (
        <p className="flex items-center justify-end gap-2 text-ink-soft">
          <Spinner />
          Starting the build
        </p>
      )}
      {runOver && chosenIndex === null && (
        <p className="text-ink-faint">The run ended before a use case was picked.</p>
      )}
    </section>
  );
}

// Holds the place of the four cards while the model writes them.
export function UseCaseListSkeleton() {
  return (
    <div className="flex animate-enter flex-col gap-3" aria-label="Proposing use cases">
      <Skeleton className="h-6 w-28" />
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex flex-col gap-3 rounded-panel border border-line bg-surface p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}
