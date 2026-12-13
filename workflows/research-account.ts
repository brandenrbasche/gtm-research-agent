// The whole agent run, top to bottom. Each `await` on a step is a checkpoint:
// the result is saved, so a crash or deploy resumes from the last finished step.
//
// This function only orchestrates. It is replayed from the saved log each time
// the run resumes, so it must not do I/O itself (no fetch, no database, no timers).
// All real work lives in the "use step" functions in ./steps.

import { closeProgressStream } from "./report-progress";
import { buildPyramid } from "./steps/build-pyramid";
import { loadAccount } from "./steps/load-account";
import { proposeUseCases } from "./steps/propose-use-cases";
import { searchWeb } from "./steps/search-web";

export async function researchAccount(companyName: string) {
  "use workflow";

  try {
    // These two do not depend on each other, so they run at the same time.
    // Rejected: running them one after the other, which is simpler to read
    // but adds the web search time on top of the lookup before the rep sees anything.
    const [account, findings] = await Promise.all([
      loadAccount(companyName),
      searchWeb(companyName),
    ]);

    const pyramid = await buildPyramid(account, findings);
    const useCases = await proposeUseCases(account, pyramid);

    return { account, findings, pyramid, useCases };
  } finally {
    // Runs whether the steps succeeded or a step failed for good, so the run
    // page is always told the run is over instead of waiting forever.
    await closeProgressStream();
  }
}
