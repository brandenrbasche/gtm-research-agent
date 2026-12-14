// The whole run, top to bottom. Each awaited step is a checkpoint: its result
// is saved, so a crash or deploy resumes from the last finished step.
//
// This function only orchestrates. It's replayed from the saved log on every
// resume, so it can't do I/O itself. All real work lives in ./steps.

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
    // Decision: web search is the only input. Rejected: a mock CRM lookup, since
    // made-up account data adds nothing the search doesn't already give us.
    const findings = await searchWeb(companyName);
    const pyramid = await buildPyramid(companyName, findings);

    // Created before the use-case step on purpose: a hook only accepts picks
    // once the run has paused after creating it, so it's ready before the
    // cards reach the page.
    const pickHook = createHook<UseCasePick>({ token: pickToken(workflowRunId) });

    const useCases = await proposeUseCases(companyName, pyramid);

    // Saved before the wait, so the research is kept even if nobody picks.
    // Sources are saved without their page text, which is large and unused.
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
    // Runs on success or failure, so the run page is always told the run is over.
    await closeProgressStream();
  }
}

// Decision: if a save still fails after Workflow's retries, log it and carry on.
// The rep is watching the live result; the saved copy is for later.
// Rejected: failing the run, which would block the pick over a database problem.
async function keepGoingIfSaveFails(save: Promise<void>) {
  try {
    await save;
  } catch (error) {
    console.error("Saving the run to Postgres failed after retries:", error);
  }
}
