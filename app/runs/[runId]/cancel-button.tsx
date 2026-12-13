"use client";

// Stops a run before its build starts (see app/api/runs/[runId]/cancel/route.ts).
//
// On success it does nothing else: the route closes the run's stream, so the
// page gets the "run-ended" line like any other ending, shows "Cancelled" and
// removes this button. Every open tab updates the same way.
//
// Decision: no "Are you sure?" step. Redoing the research takes about 30
// seconds and a few cents. Rejected: a confirm dialog, one more click and
// component for little protection.

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CancelButton({ runId }: { runId: string }) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setCancelling(true);
    setError(null);
    const response = await fetch(`/api/runs/${runId}/cancel`, { method: "POST" });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error ?? "Could not cancel the run");
      setCancelling(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {error && <span className="animate-enter text-caption text-bad">{error}</span>}
      <Button variant="secondary" loading={cancelling} onClick={cancel}>
        Cancel
      </Button>
    </div>
  );
}
