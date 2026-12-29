# 2026-12-28 - Keep e2e failure diagnostics in CI

- WHAT changed: every `E2E` matrix job uploads `test-results/` (trace.zip, screenshots, error-context.md) as artifact `e2e-failure-<matrix.artifact>` on failure (7 days, `if-no-files-found: ignore`); Playwright now also takes `screenshot: "only-on-failure"` (trace was already `retain-on-failure`; retries stay 0).
- WHY: run 52384976573 failed once in webkit account-portal with no trace, so it could not be classified.
- Rule: a CI job that runs Playwright uploads its output folder on failure.
- Failure Mode: a flake with no retained evidence is unclassifiable and gets rerun blind.
- Decision: no retries added; Visual evidence job already uploads its own artifact.
- Status: source only, no app change.
