// Step 2 of the run: search the web for the account.
// PLACEHOLDER: returns one made-up finding. The Tavily call replaces the body later.

export type Finding = {
  title: string;
  url: string;
  snippet: string;
};

export async function searchWeb(companyName: string): Promise<Finding[]> {
  "use step";

  console.log(`[searchWeb] searching for ${companyName}`);
  return [
    {
      title: `${companyName} placeholder result`,
      url: "https://example.com",
      snippet: "Placeholder until the Tavily step is built.",
    },
  ];
}
