// Takes screenshots of apps built before the workflow took them itself, and
// adds them to their run pages. Run with:
//   npm run screenshots:backfill              dry run: saves the pictures to your temp folder only
//   npm run screenshots:backfill -- --save    uploads them to Blob and updates Postgres
//
// Decision: reuse the published code. Each app's branch is still in Retool, so
// this opens it in a sandbox and takes the picture the usual way. No model
// calls, and nothing changes in Retool. Rejected: running each company again,
// which costs about $0.25 a run and builds a different app.
//
// Safe to run again: it only picks up runs that have no screenshot yet.
//
// Redeploy after --save. Finished run pages are cached until the next deploy,
// so without it, any page already visited keeps showing no screenshot.
//
// Needs in .env.local (from `vercel env pull`): DATABASE_URL, RETOOL_HOST,
// RETOOL_TOKEN, SANDBOX_SNAPSHOT_ID, BLOB_STORE_ID, VERCEL_OIDC_TOKEN.

import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { put } from "@vercel/blob";
import { createRetoolSandbox, loginToRetool, openRetoolApp, screenshotApp } from "../lib/retool-sandbox.ts";

type Run = { runId: string; companyName: string; url: string };

const AT_ONCE = 6; // sandboxes running at the same time
const save = process.argv.includes("--save");
const sql = neon(process.env.DATABASE_URL!);

const runs = (await sql`
  SELECT run_id AS "runId", company_name AS "companyName", app->>'url' AS url
  FROM research_runs
  WHERE app->>'mode' = 'retool' AND app->>'screenshotUrl' IS NULL
  ORDER BY created_at DESC
`) as Run[];

const folder = await mkdtemp(join(tmpdir(), "screenshots-"));
console.log(`${runs.length} runs without a screenshot. ${save ? "Saving to Blob and Postgres." : `Dry run, saving to ${folder}`}`);

const appIds = await findAppIds();
const failed: string[] = [];
for (let i = 0; i < runs.length; i += AT_ONCE) {
  await Promise.all(runs.slice(i, i + AT_ONCE).map(backfill));
}
console.log(`\nDone: ${runs.length - failed.length} worked, ${failed.length} failed.`);
for (const line of failed) console.log(`  ${line}`);
if (save) console.log("Now redeploy, so cached run pages pick up the screenshots.");

// One run, in its own sandbox. A failure is noted and the others carry on.
async function backfill(run: Run) {
  const label = `${run.companyName} (${run.runId})`;
  try {
    const appId = appIds.get(identifierFromUrl(run.url));
    if (!appId) throw new Error("the app is no longer in Retool");

    const sandbox = await createRetoolSandbox();
    try {
      await loginToRetool(sandbox);
      await openRetoolApp(sandbox, appId);
      const image = await screenshotApp(sandbox);

      if (save) await saveScreenshot(run.runId, image);
      else await writeFile(join(folder, `${run.companyName.replace(/[^a-z0-9]+/gi, "-")}-${run.runId.slice(-6)}.png`), image);
      console.log(`OK      ${label}`);
    } finally {
      await sandbox.stop();
    }
  } catch (error) {
    failed.push(`${label}: ${error instanceof Error ? error.message : error}`);
    console.log(`FAILED  ${label}`);
  }
}

// Same path and settings as the captureScreenshot step.
async function saveScreenshot(runId: string, image: Buffer) {
  const { url } = await put(`screenshots/${runId}.png`, image, {
    access: "public",
    contentType: "image/png",
    allowOverwrite: true,
  });
  // `||` adds the one field and leaves the rest of the saved app alone.
  await sql`
    UPDATE research_runs SET app = app || ${JSON.stringify({ screenshotUrl: url })}::jsonb
    WHERE run_id = ${runId}
  `;
}

// Every published app's ID, by its published name. We only saved each app's URL,
// and the CLI needs the ID.
// Doc: https://docs.retool.com/reference/api/v2 (GET /apps)
async function findAppIds() {
  const ids = new Map<string, string>();
  let nextToken: string | null = null;
  do {
    const query: string = nextToken ? `?limit=100&next_token=${encodeURIComponent(nextToken)}` : "?limit=100";
    const response = await fetch(`https://${process.env.RETOOL_HOST}/api/v2/apps${query}`, {
      headers: { Authorization: `Bearer ${process.env.RETOOL_TOKEN}` },
    });
    if (!response.ok) throw new Error(`Couldn't list the apps in Retool (${response.status})`);

    const page = await response.json();
    for (const app of page.data) {
      if (app.published_app_identifier) ids.set(app.published_app_identifier, app.id);
    }
    nextToken = page.next_token;
  } while (nextToken);
  return ids;
}

// "https://yourorg--late-orders-x7k2m9.retool.app" -> "late-orders-x7k2m9"
function identifierFromUrl(url: string) {
  return new URL(url).hostname.split(".")[0].split("--").slice(1).join("--");
}
