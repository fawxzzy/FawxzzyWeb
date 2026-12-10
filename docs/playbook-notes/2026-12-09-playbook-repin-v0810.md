# 2026-12-09 - Pin Playbook 0.81.0

- WHAT changed:
  - The pinned Playbook CLI moved from 0.79.0 to 0.81.0 (version, GitHub release fallback tarball URL and its SHA-256 `ee0f68c534bc0526cd64061624112ae860fcc7b9c677d9ebc61f6d3b31e6b0c0`).
  - The public portfolio proof line now reads "7 tagged releases (v0.54.0 to v0.81.0)", the true tag count from the Playbook repository (the old "10 ... v0.1.3" figure did not match the tags); it shows on the next site deploy.
- WHY it changed: Playbook v0.81.0 (tag on `f8600d42`) is the current release. There is no v0.80.0 release (0.80.0 was source-only). It makes an unknown id in `verify.policy.rules` and a non-object config section `config.invalid`, normalises exclude globs, and fails release governance closed when `docs/CHANGELOG.md` has managed markers. This repo's `playbook.config.json` is unaffected.
- Rule: the version and the fallback SHA-256 always move together, with the hash read from the downloaded release asset.
- Pattern: a re-pin touches the runtime script, its test, a required note file and any site copy that states the release count.
- Failure Mode: a copy line stating a release count drifts from the real tags unless it is recounted at each re-pin.
- Decision: pin 0.81.0 only; no `v0.80.0` pin anywhere.
- Evidence: `node --test tests/playbook-runtime.test.mjs`; local `npm run playbook:verify` on 0.81.0; this pull request's Playbook verify job.
- Status: source only; tooling pin and one copy line. No deploy needed for the pin.
