# 2026-12-29 - Pin Playbook 0.90.0

- WHAT changed:
  - The pinned Playbook CLI moved to 0.90.0 (SHA-256 `662ff2db7a7214e9b4642a7a7759cbe0cf841515ba9111358dc28c9b38782100`, hashed from the downloaded release asset (1582102 bytes) and equal to the digest GitHub reports) in `scripts/playbook-runtime.mjs`, `tests/playbook-runtime.test.mjs`, `src/data/portfolio.ts`.
  - The public portfolio proof line now reads 11 tagged releases (v0.54.0 to v0.90.0), counted from the Playbook repository tags; it shows on the next site deploy.
- WHY it changed: Zac approved the 0.90.0 release and its re-pins (2026-12-29). 0.90 adds opt-in rules; no behaviour change unless a repo opts in.
- Rule: A re-pin changes the version, the tarball URL and the SHA-256 together, in every file that carries them, with the hash read from the release asset (never typed).
- Pattern: Verify after a re-pin needs a fresh emulation receipt in repos that opt in to requireEmulationHarness.
- Failure Mode: A pin changed in only one of the runtime script, its test and the CI workflow makes local verify and CI validate different Playbook builds.
- Decision: pin 0.90.0 only; tooling pin plus one public text line (deploy-affecting content change, not deployed here).
- Evidence: this pull request's Playbook verify job and local `npm run playbook:verify` on the pinned v0.90.0 build.
- Status: source only.
