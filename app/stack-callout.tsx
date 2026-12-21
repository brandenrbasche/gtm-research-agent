// "Under the hood" on the home page: the architectural decisions behind the
// app, one line each. Worded as what we chose, not as product praise.
// Collapsed by default, so the form stays the focus of the page.

import { Disclosure } from "@/components/ui/disclosure";
import { ArrowUpRightIcon } from "@/components/ui/icons";
import { REPO_URL } from "@/lib/repo";

const STACK = [
  { product: "Workflow", role: "Each run is a durable workflow, saved step by step." },
  { product: "AI Gateway", role: "Every model call goes through it, with a fallback chain." },
  { product: "Sandbox", role: "The coding agent builds each app in a throwaway VM." },
  { product: "Blob", role: "Stores a screenshot of each built app." },
  { product: "Next.js Cache Components", role: "Live runs stream in; finished runs are cached." },
];

export function StackCallout() {
  return (
    <section className="border-t border-line pt-6">
      <Disclosure title="Under the hood">
        <div className="flex flex-col gap-3">
          <p className="text-ink-soft">The architectural decisions behind this app, and the Vercel product behind each.</p>
          <dl className="flex flex-col gap-2">
            {STACK.map(({ product, role }) => (
              <div key={product} className="grid gap-x-4 sm:grid-cols-[11rem_1fr]">
                <dt>{product}</dt>
                <dd className="text-ink-faint">{role}</dd>
              </div>
            ))}
          </dl>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 self-start text-caption text-ink-soft transition-colors duration-150 hover:text-ink"
          >
            See the code
            <ArrowUpRightIcon className="size-3" />
          </a>
        </div>
      </Disclosure>
    </section>
  );
}
