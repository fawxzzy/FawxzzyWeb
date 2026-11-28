## 2026-11-28 - Legal policies name the operator and contact

- Type: Policy copy (public legal text)
- WHAT changed: `src/config/legal.ts` gives each of the four policies (platform privacy and terms, Mazer privacy and terms) an "Operator and contact" section naming Zachariah John Harold Redfield, an individual, operating Fawxzzy or Mazer, with `fawxzzy@gmail.com` as the contact. The placeholder "current contact path published on the Fawxzzy website" is replaced by that address. The Mazer privacy policy gains a "Help messages" section for the in-app Help form (`mazer.mazer_help_requests`: email, message, build, level, mode, account id when signed in). All four documents are versioned and dated 2026-11-28.
- WHY it changed: the policies named no operator and no contact, while Fitness names both; the legal facts record requires the same identity in every policy. Zac approved the address for Web and Mazer on 2026-11-28.
- Rule: a policy states only what the legal facts record decides; no company, address, jurisdiction or entity claim until one is decided. Wording changes bump version and date together; `tests/presence-contract.test.mjs` pins the operator section, the address, the absence of entity words and the Help-message claims.
- Evidence: `node --test tests/presence-contract.test.mjs`; the legal e2e test in `tests/e2e/account-portal.spec.ts` checks the version, date, operator section and address on each route.
- Not legal advice, not counsel-approved. Scope: copy and tests only; no database, deploy, DNS or env effect.
