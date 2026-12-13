// One Tavily web search. Reference: https://docs.tavily.com/documentation/api-reference/endpoint/search
//
// Decision: a plain fetch call. Rejected: Tavily's client library, which saves
// a few lines but adds a dependency and hides the request we send.

import { FatalError } from "workflow";

export type Finding = {
  title: string;
  url: string;
  content: string; // the most relevant passages from the page, written by Tavily
  score: number; // 0 to 1: how well Tavily thinks the page matches the search words
};

const RESULTS_PER_SEARCH = 5;

// Everything we search for about one company, with repeated pages removed.
// Used by the searchWeb step and by the eval script (evals/run-eval.mts).
//
// Decision: three focused searches at once, one per layer of what the pyramid
// needs. Rejected: one broad search, which is simpler but tends to come back
// thin on strategy and internal operations.
export async function searchCompany(companyName: string): Promise<Finding[]> {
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
  return resultsPerQuery.flat().filter((finding) => {
    if (seenUrls.has(finding.url)) return false;
    seenUrls.add(finding.url);
    return true;
  });
}

// Errors that retrying cannot fix: bad request (400, 422), wrong or missing
// key (401), key or plan limit used up (432, 433). Anything else, such as rate
// limits (429) or a Tavily outage (500), is worth retrying.
const DO_NOT_RETRY = [400, 401, 422, 432, 433];

// A hung request fails after this long, so the step retries instead of stalling.
const TIMEOUT_MS = 15_000;

async function searchTavily(query: string, maxResults: number): Promise<Finding[]> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    throw new FatalError("TAVILY_API_KEY is not set");
  }

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      max_results: maxResults,
      // Decision: "basic" depth, the fast option at 1 credit. Rejected: "advanced",
      // which returns richer passages but is slower and costs 2 credits.
      search_depth: "basic",
      // Decision: no Tavily-written summary. Rejected: include_answer, which adds
      // time and puts an unsourced summary between the sources and our pyramid model.
      include_answer: false,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    const message = `Tavily search failed with ${response.status}: ${await response.text()}`;
    throw DO_NOT_RETRY.includes(response.status) ? new FatalError(message) : new Error(message);
  }

  const body: { results: Finding[] } = await response.json();
  return body.results.map(({ title, url, content, score }) => ({ title, url, content, score }));
}
