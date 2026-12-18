## 2026-12-18 - Mazer Privacy: children, public leaderboard names, self-service deletion

- Type: public Privacy copy + its contract tests and docs (no code path, no deploy effect by itself)
- WHAT changed: `src/config/legal.ts` Mazer Privacy gains "Leaderboard and your name" (username and level are public, email and account id are not shown) and "Children" (not directed to children under 13, at least 13 to have an account, deletion of an account found to belong to a child), and its choices paragraph now describes the live Delete account row on the account page (what it removes, no undo, logs and backups may keep some data). Version and date `2026-12-18`; `tests/presence-contract.test.mjs` and `tests/e2e/account-portal.spec.ts` follow.
- WHY it changed: Zac (2026-12-18) asked for a minimum-age statement, a public-leaderboard-names line and an honest deletion description before the Mazer account base grows.
- Rule: the age is the existing decided posture (not directed to under 13); a different age is an owner decision, never inferred.
- Scope: copy and tests only. Not legal advice, not counsel-approved. No database, secret, DNS or env change. Contact address unchanged (see the Mazer lane note for the fawxzzy.com address blocker).
