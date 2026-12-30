# Test contract matrix

| Surface or contract | Deterministic source/build proof | Browser proof | Portable evidence |
| --- | --- | --- | --- |
| Apps catalog | centralized catalog/media, direct-origin, install-guide, and compatibility-redirect assertions | current previews, direct launch links, WCAG, focus, overflow | `/apps` on all four emulated UI target classes |
| Bio home | copy truth in `tests/e2e/portfolio.spec.ts` (wolf, "Hey, I make apps and games.", name line, two-line bio, "See my apps" to `/apps`, LinkedIn and GitHub only; no email, no personal location, no resume file), root smoke, Person structured data | `/` content order, 44px targets, no overflow at 320/360/390, WCAG | `/` on all four emulated UI target classes |
| About (résumé) | copy truth in `tests/e2e/portfolio.spec.ts` (Experience, Education, Skills; do-not-use claims, past-tense Python; no email, no personal location), canonical metadata, footer "About me" link, sitemap entry | `/about` section order, 44px targets, no overflow at 320/360/390, WCAG | `/about` on all four emulated UI target classes |
| Discover compatibility | redirect config (`/discover` to Apps, no `/` redirect), shared nav/footer link assertions | lightweight Discover fallback, no social-profile surface, WCAG, overflow | `/discover` on all four emulated UI target classes |
| Utility/Auth | origin, return, PKCE, password, error, cooldown contracts | Login/confirm/callback/reset states, WCAG, errors | four Auth routes on all four emulated UI target classes |
| Account | session, capability, username, service-state contracts; portal copy length cap (70 characters per message, `npm run test:account-copy`); password-reset contract (recovery landing accepts one PKCE code only, return-target allowlist, fixed anti-enumeration answer, new-password rules, `npm run test:password-reset`) | signed-out/unavailable state, WCAG, overflow | `/account` on all four emulated UI target classes |
| Projects (owner-only) | owner endpoint guard/auth/owner match, owner snapshot, adapter, data-free static shell, canonical/noindex metadata | signed-out (redirect to sign-in), other-account and outage (not-found body), owner states; tab only for the verified owner; no request when signed out; main site forwards to the account origin | `/projects` and the nav on `/apps` |
| Compatibility | canonical and reversible Trove assertions | redirect/canonical/no runtime errors | `/trove` on all four emulated UI target classes |
| System/404 | shared recovery state and static-export output | no runtime errors, WCAG, overflow | real 404 surface on all four emulated UI target classes |
| Discovery and SEO | exact sitemap/robots, canonical social metadata, sanitized Organization/WebSite/SoftwareApplication/ItemList JSON-LD | public-route metadata and noindex exclusions | Apps, Discover, Trove |
| Media performance | responsive storefront derivatives and optimized route-JavaScript budget | current preview delivery without active trailer payloads | Apps in Chromium and WebKit |
| Runtime/security | Node, Actions, Docker, HTTP-header contracts | Lifeline smoke | source receipt captures exact tree/run |
| Deployment binding | missing/malformed/wrong/correct workspace bindings, clean exact-main source, CI and provider identity guards | production smoke and log verification run only after separate release authority | production receipt binds source, project, deployment, aliases, smoke, and rollback |
| Style ownership | ordered import and file-owner assertions | full cross-family regression matrix | contact sheet makes visual review portable |
| Auth email | Standard Webhooks signature, per-app theme parity with the portal tokens, every action type, escaping, contrast, link construction against the real confirm/reset route logic, mocked Resend sends, `verify_jwt = false` (`npm run test:auth-email`) | none (hermetic; preview via `npm run email:preview`) | none |
| Mazer Help notify | HMAC request signature (valid, wrong key/sig/id, missing or non-integer ts, 300 s edges, old secret header rejected, uniform 401, constant-time compare), exact `{id}` body, claim/send/finish sequence through PostgREST and mocked Resend, skip/capped/failure paths store a code only, HTML escaping, CR/LF injection, no secret or player data in logs, `verify_jwt = false` (`npm run test:mazer-help-notify`) | none (hermetic) | none |

Test-count changes must be explained in the PR and receipt by the new or removed
behavioral denominator. A green total without a contract delta is not sufficient
release evidence.
