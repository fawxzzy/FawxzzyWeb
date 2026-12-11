# 2026-12-11 - Pin Playbook 0.82.0

- WHAT changed:
  - The pinned Playbook CLI moved from 0.81.0 to 0.82.0 (version, GitHub release fallback tarball URL and its SHA-256 `57b5afe6fa87a1ad5e132644ea61b38c53c976de33485afa5e4e86800fa060df`).
  - The public portfolio proof line now reads "8 tagged releases (v0.54.0 to v0.82.0)", counted from the Playbook repository's tags after the release; it shows on the next site deploy.
- WHY it changed: Playbook v0.82.0 (tag on `9eca8e8f`, PR #87) is the current release. It honours `--out` per command or rejects it (exit 1) where no artifact is written, writes `--out` files as an artifact envelope, reads value options before a subcommand, and warns `verify.policy.rules.no-hook` under `verify --policy`. This repo runs `verify`, `ai-context` and `index` with no `--out` and no `--policy`, so its results do not change.
- Rule: the version and the fallback SHA-256 always move together, with the hash read from the downloaded release asset.
- Pattern: a re-pin touches the runtime script, its test, a required note file and any site copy that states the release count.
- Failure Mode: a copy line stating a release count drifts from the real tags unless it is recounted at each re-pin.
- Decision: pin 0.82.0 only.
- Evidence: `node --test tests/playbook-runtime.test.mjs`; local `npm run playbook:verify` on 0.82.0; this pull request's Playbook verify job.
- Status: source only; tooling pin and one copy line. No deploy needed for the pin.
