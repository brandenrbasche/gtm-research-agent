// Step 2 of the run: search the web for the account.
// PLACEHOLDER: returns one made-up finding. The Tavily call replaces the body later.

import { reportProgress } from "../report-progress";

export type Finding = {
  title: string;
  url: string;
  snippet: string;
};

export async function searchWeb(companyName: string): Promise<Finding[]> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "searchWeb", status: "started" });

  // PLACEHOLDER delay, longer than loadAccount's, so you can see the two
  // steps running at the same time and finishing at different moments.
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const findings = [
    {
      title: `${companyName} placeholder result`,
      url: "https://example.com",
      snippet: "Placeholder until the Tavily step is built.",
    },
  ];

  await reportProgress({
    step: "searchWeb",
    status: "finished",
    ms: Date.now() - startedAt,
  });
  return findings;
}
