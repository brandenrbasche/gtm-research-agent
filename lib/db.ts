// The one place the app connects to Postgres (Neon).
//
// Decision: Neon's HTTP driver, which sends each query as one fetch.
// Rejected: a WebSocket Pool, only needed for interactive transactions; every
// query here is one statement.
// Doc: node_modules/@neondatabase/serverless/README.md ("Use it", "Sessions, transactions")

import { neon } from "@neondatabase/serverless";

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Run `vercel env pull` first.");
  }
  return neon(url);
}
