// The whole agent run, top to bottom. Each `await` on a step is a checkpoint:
// the result is saved, so a crash or deploy resumes from the last finished step.
//
// This function only orchestrates. It is replayed from the saved log each time
// the run resumes, so it must not do I/O itself (no fetch, no database, no timers).
// All real work lives in the "use step" functions in ./steps.

import { createHook, getWorkflowMetadata, sleep } from "workflow";
import { PICK_TIMEOUT, pickToken, type UseCasePick } from "./pick-hook";
import { closeProgressStream } from "./report-progress";
import { buildPyramid } from "./steps/build-pyramid";
import { loadAccount } from "./steps/load-account";
import { proposeUseCases } from "./steps/propose-use-cases";
import { provisionApp } from "./steps/provision-app";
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

    // Created before the use-case step on purpose: a hook only starts accepting
    // picks once the workflow pauses after creating it, so by the time the
    // cards reach the page, it's ready.
    const { workflowRunId } = getWorkflowMetadata();
    const pickHook = createHook<UseCasePick>({ token: pickToken(workflowRunId) });

    const useCases = await proposeUseCases(account, pyramid);

    // The run pauses here, using no compute, until the rep picks or time runs out.
    const pick = await Promise.race([
      pickHook.then((payload) => payload),
      sleep(PICK_TIMEOUT).then(() => "expired" as const),
    ]);
    // Close the hook so a second click or tab gets "already picked".
    pickHook.dispose();

    if (pick === "expired") {
      return { account, findings, pyramid, useCases, app: null };
    }

    const app = await provisionApp(useCases[pick.useCaseIndex], pick.useCaseIndex);
    return { account, findings, pyramid, useCases, app };
  } finally {
    // Runs whether the steps succeeded or a step failed for good, so the run
    // page is always told the run is over instead of waiting forever.
    await closeProgressStream();
  }
}
