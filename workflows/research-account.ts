// The whole agent run, top to bottom. Each `await` on a step is a checkpoint:
// the result is saved, so a crash or deploy resumes from the last finished step.
//
// This function only orchestrates. It is replayed from the saved log each time
// the run resumes, so it must not do I/O itself (no fetch, no database, no timers).
// All real work lives in the "use step" functions in ./steps.

import { createHook, getWorkflowMetadata, sleep } from "workflow";
import { PICK_TIMEOUT, pickToken, type UseCasePick } from "./pick-hook";
import { provisionApp } from "./provision-app";
import { closeProgressStream } from "./report-progress";
import { buildPyramid } from "./steps/build-pyramid";
import { proposeUseCases } from "./steps/propose-use-cases";
import { saveResearch, saveRunEnd } from "./steps/save-research";
import { searchWeb } from "./steps/search-web";

export async function researchAccount(companyName: string) {
  "use workflow";

  const { workflowRunId } = getWorkflowMetadata();

  try {
    // Decision: the rep types any real company and the web search is the only
    // input. Rejected: a mock CRM lookup beside it. Invented account data
    // would add nothing the search doesn't already give us.
    const findings = await searchWeb(companyName);
    const pyramid = await buildPyramid(companyName, findings);

    // Created before the use-case step on purpose: a hook only starts accepting
    // picks once the workflow pauses after creating it, so by the time the
    // cards reach the page, it's ready.
    const pickHook = createHook<UseCasePick>({ token: pickToken(workflowRunId) });

    const useCases = await proposeUseCases(companyName, pyramid);

    // Saved before the wait, so the research is kept even if nobody picks.
    // Only titles, URLs and scores of the sources: the page content is large and unused.
    await keepGoingIfSaveFails(
      saveResearch({
        runId: workflowRunId,
        companyName,
        sources: findings.map(({ title, url, score }) => ({ title, url, score })),
        pyramid,
        useCases,
      }),
    );

    // The run pauses here, using no compute, until the rep picks or time runs out.
    const pick = await Promise.race([
      pickHook.then((payload) => payload),
      sleep(PICK_TIMEOUT).then(() => "expired" as const),
    ]);
    // Close the hook so a second click or tab gets "already picked".
    pickHook.dispose();

    if (pick === "expired") {
      await keepGoingIfSaveFails(saveRunEnd(workflowRunId, null, null));
      return { companyName, findings, pyramid, useCases, app: null };
    }

    const app = await provisionApp({
      runId: workflowRunId,
      companyName,
      useCase: useCases[pick.useCaseIndex],
      useCaseIndex: pick.useCaseIndex,
    });
    await keepGoingIfSaveFails(saveRunEnd(workflowRunId, pick.useCaseIndex, app));
    return { companyName, findings, pyramid, useCases, app };
  } finally {
    // Runs whether the steps succeeded or a step failed for good, so the run
    // page is always told the run is over instead of waiting forever.
    await closeProgressStream();
  }
}

// By the time an error reaches here, Workflow has already retried the save step.
//
// Decision: if saving still fails, log it and let the run carry on. The rep is
// watching the live result now; the saved copy is for later.
// Rejected: letting the error fail the run, which would block the pick (or
// hide a finished app) because of a database problem.
async function keepGoingIfSaveFails(save: Promise<void>) {
  try {
    await save;
  } catch (error) {
    console.error("Saving the run to Postgres failed after retries:", error);
  }
}
