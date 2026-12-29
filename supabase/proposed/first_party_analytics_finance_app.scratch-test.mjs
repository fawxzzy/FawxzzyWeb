// Scratch test for the PROPOSED analytics finance-app SQL (in-memory Postgres via pglite; never touches
// Supabase). Owner-run before approving the SQL; not part of CI.
// Usage: PGLITE_SANDBOX=<folder with node_modules/@electric-sql/pglite> node supabase/proposed/first_party_analytics_finance_app.scratch-test.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const sandbox = process.env.PGLITE_SANDBOX;
if (!sandbox) throw new Error("set PGLITE_SANDBOX to a folder with node_modules/@electric-sql/pglite");
const { PGlite } = createRequire(path.join(sandbox, "package.json"))("@electric-sql/pglite");
const read = (p) => fs.readFileSync(path.join(here, p), "utf8");
const live = read("../migrations/202608200001_first_party_analytics.sql");

const db = new PGlite();
await db.exec(`create role service_role; create role anon; create role authenticated;`);
await db.exec(live);
// Route constraint history is irrelevant here; only events_app_check is under test.
const insert = (app) => db.query(`insert into fawxzzy_analytics.events (event_name, product, route, app) values ('app_launch','web','/apps',$1)`, [app]);

await assert.rejects(() => insert("finance"), /events_app_check/, "before: finance rejected");
await insert("mazer");

await db.exec(read("20261229150000_first_party_analytics_finance_app.sql"));
await insert("finance");
await assert.rejects(() => insert("other"), /events_app_check/, "after: unknown app still rejected");
await insert(null);

await assert.rejects(() => db.exec(read("20261229150000_first_party_analytics_finance_app.rollback.sql")), /rows with app = finance exist/, "rollback refuses while finance rows exist");
await db.exec(`rollback`); // the refused script left its transaction open
await db.exec(`delete from fawxzzy_analytics.events where app = 'finance'`);
await db.exec(read("20261229150000_first_party_analytics_finance_app.rollback.sql"));
await assert.rejects(() => insert("finance"), /events_app_check/, "rolled back: finance rejected");
// Re-apply is idempotent from the historical state.
await db.exec(read("20261229150000_first_party_analytics_finance_app.sql"));
await insert("finance");

// Fail-closed: a drifted constraint is refused.
const drift = new PGlite();
await drift.exec(`create role service_role; create role anon; create role authenticated;`);
await drift.exec(live);
await drift.exec(`alter table fawxzzy_analytics.events drop constraint events_app_check; alter table fawxzzy_analytics.events add constraint events_app_check check (app is null or app in ('fitness'));`);
await assert.rejects(() => drift.exec(read("20261229150000_first_party_analytics_finance_app.sql")), /unexpected events_app_check definition/);
console.log("PASS first_party_analytics_finance_app scratch test");
