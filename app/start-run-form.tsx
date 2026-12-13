"use client";

// The company name box on the home page. Starts a run, then sends the rep
// to that run's page.

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Button } from "@/components/ui/button";

// Canned examples, so someone trying the demo can start with one click.
// Three of the companies the AI output is validated against (evals/rubric.ts).
const EXAMPLES = ["Figma", "Maersk", "Sweetgreen"];

export function StartRunForm() {
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  // Decision: reset the form when the page is hidden. With Cache Components,
  // Next.js keeps the home page in memory after we navigate to the run, so
  // without this, "New research" brings back a disabled box and a spinner.
  // Rejected: resetting with `bfcacheId`, which resets the whole page; this
  // form is the only state here that must not come back.
  // Doc: node_modules/next/dist/docs/app/guides/preserving-ui-state.md
  useLayoutEffect(() => {
    return () => {
      setCompanyName("");
      setError(null);
      setStarting(false);
    };
  }, []);

  async function startRun(name: string) {
    setStarting(true);
    setError(null);

    const response = await fetch("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyName: name }),
    });
    const body = await response.json();

    if (!response.ok) {
      setError(body.error ?? "Could not start the run");
      setStarting(false);
      return;
    }
    router.push(`/runs/${body.runId}`);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startRun(companyName);
  }

  // Decision: an example starts the research straight away.
  // Rejected: only filling the box, which costs a reviewer a second click.
  function handleExample(name: string) {
    setCompanyName(name);
    startRun(name);
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={companyName}
          onChange={(event) => setCompanyName(event.target.value)}
          placeholder="Company name"
          aria-label="Company name"
          autoFocus
          disabled={starting}
          className="h-8 min-w-0 flex-1 rounded-control border border-line bg-raised px-3 text-ink transition-colors duration-150 placeholder:text-ink-faint hover:border-line-strong focus:border-accent focus:outline-none disabled:opacity-50"
        />
        <Button type="submit" loading={starting} disabled={!companyName.trim()}>
          Research
        </Button>
      </form>
      <div className="flex items-center gap-2">
        <span className="text-caption text-ink-faint">Try</span>
        {EXAMPLES.map((name) => (
          <Button key={name} variant="secondary" disabled={starting} onClick={() => handleExample(name)}>
            {name}
          </Button>
        ))}
      </div>
      {error && <p className="text-bad">{error}</p>}
    </div>
  );
}
