import { StartRunForm } from "./start-run-form";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Account research</h1>
      <p className="text-zinc-600">
        Enter a company to research its business and get internal-tool use cases.
      </p>
      <StartRunForm />
    </main>
  );
}
