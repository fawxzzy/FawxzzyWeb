# 2026-12-30 - Playbook pin consistency test

- WHAT changed:
  - New `tests/playbook-pin-consistency.test.mjs` (run by `npm run playbook:test`, which the CI Playbook verify job already runs). It reads the Playbook version, download URL and SHA-256 from `scripts/playbook-runtime.mjs`, compares them with the values restated in `tests/playbook-runtime.test.mjs`, checks the CI workflows run the pin through the runtime script, and compares any workflow env pin (none today) to the runtime script.
  - The test holds no pin literal, so `repin.cjs` never edits it. `PLAYBOOK_PIN_ROOT` points it at a scratch copy for mutation proofs.
- WHY it changed: Zac asked for the pin-consistency test in every consumer repo (open-work i5). The weekly digest named the failure: a pin changed in only one place makes local verify and CI validate different builds. Mirrors Mazer #965, Fitness #343, app-kit #2.
- Rule: every place that restates the pin is compared with the runtime script by a test that names both values on failure.
- Failure Mode: Web has no workflow env pin (repin-targets.json), so its second pin place is the runtime test, not the workflow; a copied Mazer-style test that only scans workflows would pass vacuously here.
- Decision: test and note only; no app code, no deploy.
- Evidence: mutation proof on a scratch copy (version, URL, sha256 each red naming both values, green after restore); `repin.cjs plan --version 0.90.0 --from-release --repos web --check` and a simulated next-version edit stay green.
- Status: source only.
