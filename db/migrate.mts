// Creates the database tables from db/schema.sql. Run with: npm run db:migrate
//
// Local and deployed environments share one Neon database (no preview
// branches), so running this once locally sets up production too.
//
// Decision: a plain SQL file run by this short script.
// Rejected: an ORM with migrations (e.g. Drizzle). For two tables it adds a
// tool to learn and explain, and the SQL is easier to read on its own.

import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is not set. Run `vercel env pull` first.");
}

// Neon's HTTP driver takes one statement per request, so split the file at
// each semicolon that ends a line, and skip pieces that are only comments.
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const statements = schema
  .split(/;\s*$/m)
  .filter((piece) => piece.replace(/--.*$/gm, "").trim() !== "");

const sql = neon(url);
for (const statement of statements) {
  await sql.query(statement);
}
console.log(`Database is ready (${statements.length} statements run)`);
