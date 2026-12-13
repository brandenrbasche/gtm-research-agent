"use client";

// The company name box on the home page. Starts a run, then sends the rep
// to that run's page. Canned accounts are added with the Postgres step.

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartRunForm() {
  const router = useRouter();
  const [companyName, setCompanyName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStarting(true);
    setError(null);

    const response = await fetch("/api/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ companyName }),
    });
    const body = await response.json();

    if (!response.ok) {
      setError(body.error ?? "Could not start the run");
      setStarting(false);
      return;
    }
    router.push(`/runs/${body.runId}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <input
          value={companyName}
          onChange={(event) => setCompanyName(event.target.value)}
          placeholder="Company name"
          className="flex-1 rounded border border-zinc-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={starting || !companyName.trim()}
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {starting ? "Starting…" : "Research"}
        </button>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
