// The fallback for step 4: if the real Retool build fails, the rep still gets
// a link (a placeholder) and the reason the real build failed, instead of a
// run that ends with nothing.

import type { ProvisionedApp } from "@/lib/progress-events";
import { reportProgress } from "../report-progress";

export async function mockAppFallback(slug: string, fallbackReason: string): Promise<ProvisionedApp> {
  "use step";

  await reportProgress({ step: "mockAppFallback", status: "started" });
  const app: ProvisionedApp = {
    url: `https://example.com/mock-retool-app/${slug}`,
    mode: "mock",
    fallbackReason,
  };
  await reportProgress({ step: "mockAppFallback", status: "finished", ms: 0, app });
  return app;
}
