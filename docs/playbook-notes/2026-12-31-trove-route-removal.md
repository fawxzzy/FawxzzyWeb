## 2026-12-31 - Remove the /trove compatibility route

- Type: Decision
- WHAT changed: removed src/app/trove, the vercel.json /trove redirect, the robots disallow, the visual-evidence route and its *:trove baselines, the release/recovery/smoke checks, the e2e cases, and README/AGENTS/docs lines that expected /trove. Unused productIdentity.legacyCatalogName/legacyCatalogPath and the "trove" CompatibilityRoute identity were dropped.
- WHY it changed: owner asked to retire the /trove route; nothing on /, /apps or /about changes.
- Left alone on purpose: analytics compatibilitySources "trove" (stored data values), healthz catalogCapability "trove" (downstream readers; smoke pins it), project-board ids, trove-* brand asset files.
- Rule: a retired route is removed together with every script and doc that expects it, in one change.
- Status: PR open.
