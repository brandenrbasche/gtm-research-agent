// The left sidebar, on every page: the app's name, a way to start new
// research, and the recent runs.
//
// Rendering: the frame is static, so it's part of the page shell that shows
// instantly. Only the list inside <Suspense> waits for the database, and a
// skeleton holds its place until it streams in.

import Link from "next/link";
import { Suspense } from "react";
import { buttonStyles } from "@/components/ui/button";
import { PlusIcon } from "@/components/ui/icons";
import { RecentRuns, RecentRunsSkeleton } from "./recent-runs";

export function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="flex h-12 shrink-0 items-center px-4">
        <Link href="/" className="font-semibold">
          GTM Research
        </Link>
      </div>
      {/* The main action, so it's the one button in the sidebar. */}
      <div className="px-2 pb-2">
        <Link href="/" className={`${buttonStyles("secondary")} w-full`}>
          <PlusIcon className="size-3.5" />
          New research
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
