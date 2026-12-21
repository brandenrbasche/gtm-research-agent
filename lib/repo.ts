// Links to this app's code on GitHub, for the "Under the hood" sections
// on the home page and the run page.

export const REPO_URL = "https://github.com/brandenrbasche/gtm-research-agent";

export function codeUrl(path: string) {
  return `${REPO_URL}/blob/main/${path}`;
}
