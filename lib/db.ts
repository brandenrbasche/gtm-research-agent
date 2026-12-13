// The one place the app connects to Postgres (Neon).
//
// Decision: Neon's HTTP driver, `neon()`, which sends each query as one fetch.
// Rejected: a connection Pool over WebSockets, which we'd only need for
// interactive transactions; every query here is a single statement.
// Doc: node_modules/@neondatabase/serverless/README.md ("Use it", "Sessions, transactions")

import { neon } from "@neondatabase/serverless";

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Run `vercel env pull` first.");
  }
  return neon(url);
}
