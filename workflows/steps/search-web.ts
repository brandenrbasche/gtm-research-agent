// Step 1 of the run: search the web for the company.
// Its sources are the first real result the rep sees on the run page.

import { searchTavily, type Finding } from "@/lib/tavily";
import { reportProgress } from "../report-progress";

export type { Finding };

const RESULTS_PER_SEARCH = 5;

export async function searchWeb(companyName: string): Promise<Finding[]> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "searchWeb", status: "started" });

  // Decision: three focused searches at once, one per layer of what the pyramid
  // needs. Rejected: one broad search, which is simpler but tends to come back
  // thin on strategy and internal operations.
  // If any one search fails, the whole step retries, and all three run again.
  const queries = [
    `${companyName} company overview products customers`,
    `${companyName} strategy priorities recent news`,
    `${companyName} operations teams internal processes`,
  ];
  const resultsPerQuery = await Promise.all(
    queries.map((query) => searchTavily(query, RESULTS_PER_SEARCH)),
  );

  // The same page often comes back from more than one search; keep the first.
  const seenUrls = new Set<string>();
  const findings = resultsPerQuery.flat().filter((finding) => {
    if (seenUrls.has(finding.url)) return false;
    seenUrls.add(finding.url);
    return true;
  });

  await reportProgress({
    step: "searchWeb",
    status: "finished",
    ms: Date.now() - startedAt,
    // Only titles and links go to the page; the full passages stay in the run
    // for the pyramid step, which keeps each stream event small.
    sources: findings.map(({ title, url }) => ({ title, url })),
  });
  return findings;
}
