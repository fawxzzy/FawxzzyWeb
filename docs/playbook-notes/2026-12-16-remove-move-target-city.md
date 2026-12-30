## 2026-12-16 - Public site names no move-target city

- Type: Content (public page) and test
- WHAT changed: the portfolio hero and contact location in `src/data/portfolio.ts` now read "Michigan · Open to remote (US)". New `tests/site-content-location.test.mjs` (run by `npm run test:repo-hygiene`) fails if any tracked text file names the move-target cities or says the owner is moving; the course credential "UC San Diego on Coursera" is the only admitted hit.
- WHY it changed: owner decision 2026-12-16, the public site must not name where the owner is moving.
- Rule: location text on the site is that one string; no city names or sentences about moving. (2026-12-29: reworded when the scan's regex was fixed and began matching this word; meaning unchanged.)
- Evidence: `npm run test:repo-hygiene`; `npm run playbook:verify`.
