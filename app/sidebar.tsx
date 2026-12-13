// The left sidebar, on every page: the app's name, a way to start new
// research, and the recent runs.
//
// Rendering: the frame is static, so it's part of the page shell that shows
// instantly. Only the list inside <Suspense> waits for the database, and a
// skeleton holds its place until it streams in.

import Link from "next/link";
import { Suspense } from "react";
import { PlusIcon } from "@/components/ui/icons";
import { RecentRuns, RecentRunsSkeleton } from "./recent-runs";

export function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="flex h-12 shrink-0 items-center justify-between px-4">
        <Link href="/" className="font-semibold">
          GTM Research
        </Link>
        <Link
          href="/"
          aria-label="New research"
          title="New research"
          className="flex size-8 items-center justify-center rounded-control text-ink-soft transition-colors duration-150 hover:bg-raised hover:text-ink"
        >
          <PlusIcon />
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-2 pb-4">
        <h2 className="flex h-8 items-center px-2 text-caption font-medium text-ink-faint">Recent</h2>
        <Suspense fallback={<RecentRunsSkeleton />}>
          <RecentRuns />
        </Suspense>
      </nav>
    </aside>
  );
}
