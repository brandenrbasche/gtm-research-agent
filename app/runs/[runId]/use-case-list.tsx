// The four proposed internal tools, one card per critical capability.
// Picking one to build comes in the next step.

import type { UseCase } from "@/lib/use-cases";

export function UseCaseList({ useCases }: { useCases: UseCase[] }) {
  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
      {useCases.map((useCase) => (
        <li key={useCase.title} className="flex flex-col gap-2 rounded border border-zinc-200 p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {useCase.capability}
          </p>
          <h3 className="text-base font-semibold">{useCase.title}</h3>
          <p className="text-zinc-700">{useCase.whatItDoes}</p>
          <p className="text-zinc-600">
            <span className="font-medium">Why it matters: </span>
            {useCase.whyItMatters}
          </p>
          <p className="text-zinc-600">
            <span className="font-medium">Used by: </span>
            {useCase.users}
          </p>
          <ul className="flex flex-wrap gap-1">
            {useCase.dataItUses.map((data) => (
              <li key={data} className="rounded bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
                {data}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
