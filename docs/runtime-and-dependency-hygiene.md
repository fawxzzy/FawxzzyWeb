# Runtime and dependency hygiene

This receipt governs the source-side runtime, dependency, CI, and baseline HTTP-header contract for FawxzzyWeb. It does not authorize or perform a deployment.

## Runtime contract

- `package.json`, GitHub Actions, both Docker build/runtime stages, and the existing Vercel project target Node.js 24.
- CI uses the current major releases of the official checkout and setup-node actions.
- CI builds the Lifeline container from the exact source head without publishing or deploying it.
- Next.js and `eslint-config-next` remain version-aligned on the audited 16.4.6 patch (raised from 16.2.11 on 2026-12-09).
- `npm run verify` runs a deterministic contract check before building the application.

## Advisory disposition

The pre-change audit reported five advisories: direct Next.js and bundled PostCSS runtime advisories, a `serve-handler`/ESLint `brace-expansion` advisory, and development-only Babel and YAML advisories. Compatible dependency and transitive patches are applied through the lockfile. The result has no low, high, or critical advisories.

The earlier PostCSS residual (Next.js 16.2.11 bundled PostCSS 8.4.31) is closed: Next.js 16.4.6 depends on PostCSS 8.5.23 and the nested 8.4.31 copy is gone from the lockfile.

### 2026-12-09 security upgrade

Dependabot reported 46 open alerts: Next.js (16 advisories, fixed in 16.4.5), `sharp` (fixed in 0.35.5), `ajv` (fixed in 8.18.0) and transitive `postcss`, `nanoid`, `fast-uri`, `source-map-js`, `brace-expansion`, `cross-spawn`, `js-yaml`, `minimatch` and `browserslist`. Next.js and `eslint-config-next` moved to 16.4.6 and `sharp` to 0.35.5 (exact pins, matching Next.js 16.4.6's optional `sharp ^0.35.5`); `npm audit fix` without `--force` lifted every transitive package to a patched version inside its parents' ranges. No `overrides` entry was needed.

One moderate advisory remains classified: `ajv` 8.17.1 (GHSA-2g4f-4pwh-qvx6, ReDoS through the `pattern` keyword with the `$data` option). `ajv` stays on 8.17.1 because `src/server/operations/runtime.mjs` refuses to load the vendored platform runtime unless `ajv` matches the version locked by the upstream `fawxzzy/fawxzzy-platform` commit it was sealed from, and upstream still pins 8.17.1. The only `ajv` caller in this repository is that vendored runtime, which constructs `Ajv2020` without `$data`, so the vulnerable path is not reachable. Remove the residual by bumping `ajv` upstream first, then re-vendoring the runtime with its new provenance and pin.

`serve-handler` remains an application dependency because the repository uses it to exercise the exported production artifact. It is a local verification server and is not the Vercel request runtime.

## HTTP-header baseline

Every Vercel-served path is configured with:

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY`
- `Permissions-Policy: camera=(), geolocation=(), microphone=()`

Vercel already supplies HSTS for production. A Content Security Policy is intentionally deferred to a dedicated Auth/media lane: Supabase connectivity, account callbacks, trailer delivery, and preview tooling need explicit source-list and browser proof before CSP can safely become enforced policy.

## Verification and release boundary

The maintenance lane must pass lint, the public Auth-key guard, the runtime-hygiene contract, an optimized build, Lifeline smoke, Chromium, mobile WebKit, and a non-published Docker build. Docker is not installed in the local Codex runtime, so the exact-head hosted CI job is authoritative for the container build. A source merge is not deployment authority. Security headers become public only after a separately authorized production release and route-aware readback.
