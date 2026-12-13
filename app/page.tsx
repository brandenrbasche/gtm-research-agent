// The home page: start research on a company. Nothing here needs the server
// at request time, so it's part of the static shell that shows instantly; the
// form is the only interactive part.

import { StartRunForm } from "./start-run-form";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-col justify-center gap-6 px-6 py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-display font-semibold">Research a company</h1>
        <p className="text-ink-soft">
          Get its value pyramid, four internal-tool ideas, and one of them built as a Retool app.
        </p>
      </div>
      <StartRunForm />
    </div>
  );
}
