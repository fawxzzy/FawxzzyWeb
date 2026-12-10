## 2026-12-09 - Pin browser CI jobs to ubuntu-24.04

- Type: CI hardening
- WHAT changed:
  - `static-checks`, `e2e` and `visual-evidence` in `.github/workflows/ci.yml` (the jobs that call `.github/actions/setup` with `browsers: "true"`) now run on `ubuntu-24.04` instead of `ubuntu-latest`. Job names are unchanged, so the required `verify` check is unaffected.
  - The setup action's Playwright browser cache key now includes the runner OS release (`/etc/os-release` ID-VERSION_ID) instead of only `runner.os`. Found when the pin first ran: the old key `playwright-Linux-<version>-chromium-webkit` restored a webkit build saved on ubuntu-26.04 onto ubuntu-24.04, and webkit failed to launch (`libicudata.so.78: cannot open shared object file`); that red run is the evidence.
  - New `tests/ci-runner-pin.test.mjs` (`npm run test:ci-runner-pin`, part of `npm run verify`) parses every workflow and fails when a job that uses the setup action with `browsers: "true"`, or runs `playwright install` / `install-deps` / `apt install`, has a `runs-on` that is not an exact `ubuntu-NN.NN`.
- WHY it changed: `ubuntu-latest` now resolves to `ubuntu-26.04` (codename resolute). On main run 48458813870, attempt 1, job "Static checks" failed in the setup action step `npx playwright install-deps chromium webkit` (apt "Unable to locate package ...", exit 100). That job's apt run listed only the Microsoft repository, not the Ubuntu archive; sibling jobs on the same image and version (20261207.23.1) passed, and attempt 3 passed on image version 20261129.15.1, still labelled 26.04. So the failure is intermittent on 26.04, not tied to the change under test. Mazer (`verify.yml`, `offline-shell-nightly.yml`) and Fitness (`auth-design-system-contracts.yml`) already pin `ubuntu-24.04` for the same reason.
- Rule: a job that installs browsers or system packages runs on an exact, pinned runner image, never a floating `-latest` label.
- Failure Mode: floating runner labels move without a commit, so a red CI run can come from the image rather than the change under test.
- Pattern: a cache of per-distro binaries must be keyed by the distro release, or a runner change makes it restore binaries that cannot run.
- Decision: pin to `ubuntu-24.04` and revisit when Playwright supports the newer image. Non-browser jobs (`lifeline-container`, `verify`, `playbook-verify`) stay on `ubuntu-latest`.
- Evidence: `gh api repos/fawxzzy/FawxzzyWeb/actions/runs/48458813870/attempts/1/jobs` and job logs (Runner Image: ubuntu-26.04); `node --test tests/ci-runner-pin.test.mjs` (also run against the pre-change `ci.yml`, where it fails for all three jobs); this pull request's own CI run logs show the runner image per browser job.
- Status: source only; CI config and one test. No deploy needed.
