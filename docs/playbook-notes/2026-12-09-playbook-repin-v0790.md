# 2026-12-09 - Pin Playbook 0.79.0 and add .playbookignore

- WHAT changed:
  - The pinned Playbook CLI moved from 0.76.0 to 0.79.0 (version, GitHub release fallback tarball URL and its SHA-256 `4d3175c62550c6e4a2b16512fc3a924faf559a08e3bcb20416ea5272f9587c92`).
  - Added a root `.playbookignore` (dependency folders, build output, test reports and captures, caches, the two generated board files) so `playbook index` skips non-authoritative paths. The module list is unchanged (app, components, config, data, lib, server, styles).
  - The public portfolio proof line now reads "10 tagged releases (v0.1.3 to v0.79.0)"; it shows on the next site deploy.
- WHY it changed: Playbook v0.79.0 (tag on `7e267bfc`) is the current release. It fails an unknown `--rule` id and a wrong-type rule config (`config.invalid`), normalises leading `/`, `./` and `\` in globs, and no longer counts a CRLF-only changelog change as an update. This repo's `playbook.config.json` and globs are unaffected.
- Rule: the version and the fallback SHA-256 always move together, with the hash read from the downloaded release asset.
- Evidence: `node --test tests/playbook-runtime.test.mjs`; local `npm run playbook:verify` on 0.79.0; this pull request's Playbook verify job.
- Status: source only; tooling pin, ignore file and one copy line. No deploy needed for the pin.
