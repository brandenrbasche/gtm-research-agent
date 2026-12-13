// Builds the sandbox "template": a snapshot of a sandbox with the build tools
// (Retool CLI, Claude Code, Retool's skill) already installed.
// Run with: npm run sandbox:snapshot
// Then save the printed ID as SANDBOX_SNAPSHOT_ID in Vercel (all environments)
// and run `vercel env pull`. Re-run this to pick up newer versions of the tools.
//
// It never logs in to Retool, so no token is saved into the template.
//
// Decision: the snapshot never expires (expiration: 0).
// Rejected: the default, 30 days after last use. A quiet month before a demo
// would silently expire it. Builds would still work (they fall back to
// installing the tools), just a little slower.
//
// Snapshots only work in the region they were made in (iad1 by default),
// the same region our functions run in.
// Doc: https://vercel.com/docs/sandbox/concepts/snapshots
//
// The ".ts" in the import below is needed because plain Node runs this file;
// tsconfig's allowImportingTsExtensions lets TypeScript accept it.

import { createRetoolSandbox } from "../lib/retool-sandbox.ts";

// An empty snapshot ID makes createRetoolSandbox start from the plain image
// and install the tools, which is exactly the state we want to save.
const sandbox = await createRetoolSandbox("");
console.log(`Sandbox ${sandbox.name} ready; saving the snapshot (this stops the sandbox)…`);

const snapshot = await sandbox.snapshot({ expiration: 0 });
console.log(`\nSANDBOX_SNAPSHOT_ID=${snapshot.snapshotId}`);
