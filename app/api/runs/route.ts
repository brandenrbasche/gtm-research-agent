// POST /api/runs  { "companyName": "Acme" }  ->  { "runId": "..." }
//
// Starts a run and returns straight away. The work happens in the background,
// so this request is never held open for the length of the research.
// The runId is what the run page URL is built from.

import { start } from "workflow/api";
import { researchAccount } from "@/workflows/research-account";

export async function POST(request: Request) {
  const body = await request.json();
  const companyName = String(body.companyName ?? "").trim();

  if (!companyName) {
    return Response.json({ error: "companyName is required" }, { status: 400 });
  }

  const run = await start(researchAccount, [companyName]);
  return Response.json({ runId: run.runId });
}
