import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";

const nextConfig: NextConfig = {
  // Cache Components: each page is a static shell served straight away, with
  // the dynamic parts (inside <Suspense>) streamed in at request time.
  cacheComponents: true,
  // Goes with Cache Components: a <Link> preloads the target page's static
  // shell rather than the whole page.
  partialPrefetching: true,
  // How Tailwind CSS is loaded (set up by create-next-app).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// withWorkflow turns on the "use workflow" and "use step" directives.
// Without it those strings are ignored and the code runs as ordinary functions.
export default withWorkflow(nextConfig);
