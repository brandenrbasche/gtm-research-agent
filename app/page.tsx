// The home page: start research on a company. Nothing here needs the server at
// request time, so it's all static shell; the form and the toggle run in the browser.

import { StackCallout } from "./stack-callout";
import { StartRunForm } from "./start-run-form";

export default function Home() {
  return (
    // Placed from the top, not centered: centered content would shift up when
    // "Under the hood" opens, moving the form and the button just clicked.
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-6 pt-[30dvh] pb-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-display font-semibold">Research a company</h1>
        <p className="text-ink-soft">
          Get its value pyramid, four internal-tool ideas, and one of them built as a Retool app.
        </p>
      </div>
      <StartRunForm />
      <StackCallout />
    </div>
  );
}
