## 2026-12-18 - Mazer Privacy: the deletion sentence now names everything Delete account removes

- Type: public Privacy copy + its contract test and docs (no code path, no deploy effect by itself)
- WHAT changed: the self-service deletion paragraph in `src/config/legal.ts` (Mazer Privacy, "Current commercial status and choices") understated the real flow. It now also names the Fitness workouts, routines and history, and says Discord feedback and moderation records stay with no link to the person, matching `AUTH_COPY.deleteList` and `account_api.account_delete_self` v2. The lead-in, the age/children wording and the contact line are unchanged. `tests/presence-contract.test.mjs` pins the new claims; `docs/legal-center.md` lists them. Version and date stay `2026-12-18` (same day as the section it amends).
- WHY it changed: Zac (2026-12-18) asked that the public text never promise less (or more) than the Delete account screen lists.
- Rule: the public deletion sentence and `AUTH_COPY.deleteList` change together; the contract test pins the sentence.
- Scope: copy, test and docs only. No database, secret, DNS or env change.
