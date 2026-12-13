// Step 5 of the run: build the demo app for the use case the rep picked.
// PLACEHOLDER: returns a fake app link. The Retool CLI in Vercel Sandbox
// replaces the body later, and this mock stays as the fallback path.

import type { ProvisionedApp } from "@/lib/progress-events";
import type { UseCase } from "@/lib/use-cases";
import { reportProgress } from "../report-progress";

export async function provisionApp(useCase: UseCase, useCaseIndex: number): Promise<ProvisionedApp> {
  "use step";

  const startedAt = Date.now();
  // The started event carries the pick, so every open page shows which card
  // was chosen, including a second tab or a page reloaded after the pick.
  await reportProgress({ step: "provisionApp", status: "started", pickedUseCaseIndex: useCaseIndex });

  // PLACEHOLDER delay so you can watch the step run.
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const slug = useCase.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const app: ProvisionedApp = { url: `https://example.com/mock-retool-app/${slug}`, mode: "mock" };

  await reportProgress({
    step: "provisionApp",
    status: "finished",
    ms: Date.now() - startedAt,
    app,
  });
  return app;
}
