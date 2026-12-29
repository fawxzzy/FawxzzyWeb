## 2026-12-29 - Finance account claims (W-B, held: DO NOT MERGE until Finance sign-in is verified live)

- Type: Source change + copy tests. Stacked on W-A (claude/finance-web-golive). No deploy, no database, no env.
- WHAT changed (account claims only, nothing else):
  - `src/lib/auth/copy-matrix.ts` lead.account: "Works in Fitness, Mazer, and Finance." (shortened: the longer line wrapped and overflowed the locked mobile viewport by 11 px, caught by `account-portal.spec.ts:3053`) (and `docs/auth-surface-family.md` line 37).
  - `src/data/apps.ts` Finance card: description restores "data kept private to your own Fawxzzy account"; the device story now says sign-in through the Fawxzzy account instead of "There is no sign-in yet".
  - `tests/e2e/fawxzzyweb.spec.ts`: the W-A pin (no account/private word) is relaxed to require the account claim and still forbid sync, cloud, bank and reminder promises.
  - `tests/account-copy-matrix.test.mjs`: pins the new lead.
- WHY: spec (Zac 2026-12-29): sign-in through account.fawxzzy.com, data per account. W-A shipped everything except these claims because they must not go live before Finance sign-in is verified against the live account portal.
- Same-class sweep (spot | file | same bug? | action):
  - `docs/shared-account-portal-phase1.md` app list | no (already says Finance was added to the typed catalog) | none
  - legal pages | `src/config/legal.ts`, `docs/legal-center.md` | maybe (privacy wording names Fitness and Mazer data) | follow-up for the owner, not changed here
  - Finance `latestUpdate` "Installable and kept on your device" | `src/data/apps.ts` | no (still true) | left as is
- Merge gate: merge only after the home session confirms real Finance sign-in works; nothing here was checked on a real phone.
