// Step 1 of the run: find what our own systems know about the account.
// PLACEHOLDER: returns a made-up record. The Postgres lookup replaces the body later.

export type Account = {
  name: string;
  industry: string;
};

export async function loadAccount(companyName: string): Promise<Account> {
  "use step";

  console.log(`[loadAccount] looking up ${companyName}`);
  return { name: companyName, industry: "unknown" };
}
