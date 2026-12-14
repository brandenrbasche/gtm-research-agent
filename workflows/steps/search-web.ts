// Step 1: search the web for the company. Its sources are the first result
// the rep sees.

import { searchCompany, type Finding } from "@/lib/tavily";
import { reportProgress } from "../report-progress";

export async function searchWeb(companyName: string): Promise<Finding[]> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "searchWeb", status: "started", companyName });

  // Three searches at once (see lib/tavily.ts). If one fails, the step
  // retries all three.
  const findings = await searchCompany(companyName);

  await reportProgress({
    step: "searchWeb",
    status: "finished",
    ms: Date.now() - startedAt,
    // Only titles, links and scores go to the page, to keep events small. The
    // page text stays in the run for the pyramid step. Scores drive the
    // weak-search warning.
    sources: findings.map(({ title, url, score }) => ({ title, url, score })),
  });
  return findings;
}
