# ai-dev-starter

The standard files every app gets, so any AI tool or person works on it the same way: instructions, a one-page state, task tiers, standards, checks, tests, screenshots and CI. Copy them into a new or existing app; then fill in the `<placeholders>`.

Works with the account skills `app-build`, `app-review` and `app-release`. Any tool that reads `AGENTS.md` (Claude Code, Copilot, Cursor, Codex, Gemini) gets the same rules.

## What is in it
| File | Purpose | Edit per app? |
|---|---|---|
| `AGENTS.md` | Rules and commands for AI tools (open standard) | Yes: name, stack, start command, app rules |
| `CLAUDE.md` | Points Claude Code at `AGENTS.md`, the skills and the reviewer | No |
| `ai-dev/STATE.md` | One page: where things stand, what is next | Yes, every session |
| `ai-dev/HANDOVER.md` | Dated record of every change, newest first | Every change |
| `ai-dev/routing.md` | Four task tiers, gates, what blocks a release | Rarely |
| `ai-dev/task-brief.md`, `handover-entry.md` | Templates | No |
| `ai-dev/design-standard.md` | The look and structure screens must have | Add app tokens if useful |
| `ai-dev/security-baseline.md` | Security checklist by ASVS chapter | Rarely |
| `ai-dev/release-checklist.md` | Release and Windows install steps | Rarely |
| `ai-dev/lessons.md` | Short reusable lessons | When something is learned |
| `ai-dev/screenshots.json` | Start command, sign-in, pages to screenshot | Yes |
| `ai-dev/smoke.json` | Pages to check on the Windows server | Yes |
| `ai-dev/github-setup.md` | GitHub settings to switch on (owner) | No |
| `tools/check_repo.py` | Secrets, inline script/style ratchet, pins, state | No |
| `tools/run_tests.py` | Every test, one command, one summary | List script suites in `test_scripts.txt` |
| `tools/screenshots.py` | Desktop and phone screenshots, flags broken pages | No |
| `tools/check_wheels.py` | Every pinned version is in the offline wheels folder | No |
| `tools/smoke_test.ps1` | Read-only checks on the Windows server | No |
| `tools/known_failures.txt` | The only failures allowed, each with a reason | When agreed |
| `.github/workflows/ci.yml` | Linux checks and tests, Windows job, screenshots | Rarely |
| `.github/pull_request_template.md` | What every pull request reports | No |
| `.claude/settings.json` | Blocks reading secrets and pushing to `main` | Add app paths if needed |
| `.claude/agents/reviewer.md` | Read-only independent reviewer | No |
| `.claude/skills/` | Eight reviewed third-party skills (testing, security), pinned | No |
| `ai-dev/third-party-skills.md` | Their sources, commits, licences, network use and changes | When updated |
| `.github/dependabot.yml` | Proposes updates to the pinned GitHub Actions | No |

## Adding it to an app
1. Copy everything except this README into the app repository's root. Keep the app's own README.
2. Fill in `AGENTS.md`, `ai-dev/STATE.md`, `ai-dev/screenshots.json` and `ai-dev/smoke.json`.
3. Pin every requirement with `==`.
4. `python tools/check_repo.py` (first run writes `tools/csp_baseline.json`) and `python tools/run_tests.py`.
5. Commit on a branch, open a pull request, and read the first CI run.
6. Switch on the GitHub settings in `ai-dev/github-setup.md`.

In Claude Code you can instead say: "Use the app-build skill. Add the ai-dev-starter files to this repo and fill them in from the code."

## Verified
On a sample Flask app (Linux, Python 3.13, 5 Dec 2026): `check_repo` passes, and fails on an inline style; `run_tests` passes, and fails on a broken test; `screenshots` signs in and captures four pages, fails on a missing script and on a wrong password, and stops the app afterwards; `check_wheels` flags a version missing from the wheels folder. The CI workflow is the same as the one running on the OT Security Platform. `smoke_test.ps1` has not been run on Windows yet.
