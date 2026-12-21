// Stage 4, Ready: a picture of the built app and the link to it.
//
// Decision: at the top of the page, above the research, because it's what the
// run was for. It appears as soon as the coding agent finishes: the picture is
// ready in seconds, while publishing to Retool takes about a minute more.
// Rejected: below the build steps, where a finished run hid it under everything.

import Image from "next/image";
import { Banner } from "@/components/ui/banner";
import { buttonStyles } from "@/components/ui/button";
import { ArrowUpRightIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import type { ProvisionedApp } from "@/lib/progress-events";
import type { RunState } from "./run-state";

// Whether there's anything to show yet. The run page also uses it to decide
// when to scroll up here.
export function hasAppResult(state: RunState) {
  return state.app !== null || state.screenshot !== "none";
}

export function AppResult({ state }: { state: RunState }) {
  if (!hasAppResult(state)) return null;

  return (
    <section id="stage-ready" className="flex scroll-mt-8 animate-enter flex-col gap-3">
      {state.app?.mode === "mock" ? (
        <BuildFailed app={state.app} />
      ) : (
        <AppStatus app={state.app} runOver={state.outcome !== null} />
      )}
      <Screenshot screenshot={state.screenshot} />
    </section>
  );
}

// The link to the live app, or "Publishing" until there is one. Says up front
// that the link needs a login, so nobody is surprised by Retool's sign-in page.
function AppStatus({ app, runOver }: { app: ProvisionedApp | null; runOver: boolean }) {
  if (!app) {
    if (runOver) return null; // the run stopped before publishing finished
    return (
      <p className="flex items-center gap-3 rounded-panel border border-line bg-surface p-4 text-ink-soft">
        <span className="text-accent"><Spinner /></span>
        Your app is built. Publishing it to Retool…
      </p>
    );
  }

  return (
    <div className="flex animate-enter items-center gap-4 rounded-panel border border-good/40 bg-good/10 p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium">Your Retool app is live</p>
        <p className="text-caption text-ink-soft">
          It’s in a private Retool workspace, so opening it needs a login to that workspace.
        </p>
      </div>
      <a href={app.url} target="_blank" rel="noreferrer" className={buttonStyles("primary")}>
        Open in Retool
        <ArrowUpRightIcon className="size-3.5" />
      </a>
    </div>
  );
}

// Why the build failed, with the placeholder link so it's never mistaken for
// the real thing.
function BuildFailed({ app }: { app: ProvisionedApp }) {
  return (
    <Banner tone="bad" title="The Retool build failed">
      {app.fallbackReason ?? "Unknown error"}. This placeholder link stands in for the app:{" "}
      <a href={app.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
        {app.url}
      </a>
    </Banner>
  );
}

// The caption is honest about what this is: the app's code drawn in the
// sandbox, not a picture of the published page in Retool.
function Screenshot({ screenshot }: { screenshot: RunState["screenshot"] }) {
  if (screenshot === "none") return null;

  return (
    <figure className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-panel border border-line bg-surface">
        {screenshot === "loading" ? (
          // Same shape as the picture, so the page doesn't jump when it arrives.
          <Skeleton className="aspect-[8/5] w-full" />
        ) : (
          <a href={screenshot.url} target="_blank" rel="noreferrer" className="block">
            <Image
              src={screenshot.url}
              alt="The first screen of the built app"
              width={1440}
              height={900}
              sizes="(min-width: 1024px) 48rem, 100vw"
              className="h-auto w-full animate-enter"
            />
          </a>
        )}
      </div>
      <figcaption className="text-caption text-ink-faint">
        {screenshot === "loading"
          ? "Taking a screenshot of your app…"
          : "The app’s first screen, captured in Vercel Sandbox right after the build. Sample data."}
      </figcaption>
    </figure>
  );
}
