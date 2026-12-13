// Step 1 of the run: search the web for the company.
// Its sources are the first real result the rep sees on the run page.

import { searchCompany, type Finding } from "@/lib/tavily";
import { reportProgress } from "../report-progress";

export async function searchWeb(companyName: string): Promise<Finding[]> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "searchWeb", status: "started", companyName });

  // Three searches at once (see lib/tavily.ts). If any one fails, the whole
  // step retries, and all three run again.
  const findings = await searchCompany(companyName);

  await reportProgress({
    step: "searchWeb",
    status: "finished",
    ms: Date.now() - startedAt,
    // Only titles, links and scores go to the page; the full passages stay in
    // the run for the pyramid step, which keeps each stream event small.
    // The scores let the page warn when the search came back weak.
    sources: findings.map(({ title, url, score }) => ({ title, url, score })),
  });
  return findings;
}
