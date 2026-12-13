"use client";

// The four proposed internal tools, one card per critical capability.
// The rep selects a card, then confirms with the build button below.
//
// Decision: select, then confirm. Rejected: building on the first click on a
// card, which is one click faster but easy to trigger by accident, and a build
// can't be taken back.

import { useState } from "react";
import type { UseCase } from "@/lib/use-cases";

type Props = {
  runId: string;
  useCases: UseCase[];
  pickedIndex: number | null; // the pick the run received, from the stream; null until then
  runEnded: boolean;
};

export function UseCaseList({ runId, useCases, pickedIndex, runEnded }: Props) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [submittedIndex, setSubmittedIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The stream is the source of truth. submittedIndex only covers the moment
  // between a successful pick and the run reporting it back.
  const chosenIndex = pickedIndex ?? submittedIndex;
  const locked = chosenIndex !== null || runEnded;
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
      const body = await response.json();
      setError(body.error ?? "Could not start the build");
    }
    setSubmitting(false);
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <ul className="grid gap-3 sm:grid-cols-2">
        {useCases.map((useCase, index) => (
          <li key={useCase.title}>
            {/* A button holds only inline elements, so the inner parts are
                <span className="block"> rather than headings and paragraphs. */}
            <button
              type="button"
              onClick={() => setSelectedIndex(index)}
              disabled={locked}
              aria-pressed={highlightedIndex === index}
              className={[
                "flex h-full w-full flex-col gap-2 rounded p-4 text-left text-sm",
                highlightedIndex === index
                  ? "border-2 border-black"
                  : "border border-zinc-200 enabled:hover:border-zinc-400",
                chosenIndex !== null && chosenIndex !== index ? "opacity-50" : "",
              ].join(" ")}
            >
              <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">
                {useCase.capability}
              </span>
              <span className="block text-base font-semibold">{useCase.title}</span>
              <span className="block text-zinc-700">{useCase.whatItDoes}</span>
              <span className="block text-zinc-600">
                <span className="font-medium">Why it matters: </span>
                {useCase.whyItMatters}
              </span>
              <span className="block text-zinc-600">
                <span className="font-medium">Used by: </span>
                {useCase.users}
              </span>
              <span className="flex flex-wrap gap-1">
                {useCase.dataItUses.map((data) => (
                  <span key={data} className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                    {data}
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {!locked && (
        <button
          type="button"
          onClick={handleBuild}
          disabled={selectedIndex === null || submitting}
          className="self-start rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {submitting
            ? "Starting…"
            : selectedIndex === null
              ? "Select a use case to build"
              : `Build "${useCases[selectedIndex].title}" in Retool`}
        </button>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {runEnded && chosenIndex === null && (
        <p className="text-sm text-zinc-500">This run ended before a use case was picked.</p>
      )}
    </div>
  );
}
