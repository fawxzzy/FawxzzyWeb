# 2026-12-29 - Playbook join (agent-entry block, config sync)

- WHAT changed:
  - `playbook join --write` (v0.90.0) added the generated block between the `PLAYBOOK:AGENT_ENTRY` markers at the end of `AGENTS.md`; every existing line is kept.
  - `playbook.config.json` gains `verify.rules.requireAgentEntry` (file `AGENTS.md`, command `node scripts/playbook-runtime.mjs`), added by hand because join will not rewrite a config that is not in canonical JSON form. `requireEmulationHarness` + `requireReceipt` are unchanged.
  - `scripts/playbook-runtime.mjs` lets `join` through the bridge allow-list; the `playbook-verify` job in `.github/workflows/ci.yml` runs `join --check` after the verify gate (no new job name).
- WHY it changed: build step 4 of docs/PLAYBOOK_SPEC.md (consumer join); agents get one maintained entry point and `join --check` proves it stays in sync.
- Rule: A generated block is refreshed by its command, never edited by hand; CI runs the check.
- Failure Mode: `join --write` also creates `.github/workflows/playbook-verify.yml`, a second verify workflow; it was not kept because `ci.yml` already runs verify and a new job name would not match the required check.
- Evidence: `join --check` exits 0; local Playbook verify.
- Status: source only.
