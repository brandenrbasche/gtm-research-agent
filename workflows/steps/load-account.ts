// Step 1 of the run: find what our own systems know about the account.
// PLACEHOLDER: returns a made-up record. The Postgres lookup replaces the body later.

import { reportProgress } from "../report-progress";

export type Account = {
  name: string;
  industry: string;
};

export async function loadAccount(companyName: string): Promise<Account> {
  "use step";

  const startedAt = Date.now();
  await reportProgress({ step: "loadAccount", status: "started" });

  // PLACEHOLDER delay so you can watch the step go from started to finished.
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const account = { name: companyName, industry: "unknown" };

  await reportProgress({
    step: "loadAccount",
    status: "finished",
    ms: Date.now() - startedAt,
  });
  return account;
}
