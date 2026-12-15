# GitHub settings (once per repository, by the owner)

These make the approval rules real instead of instructions an AI can ignore. Only the owner can switch them on.

## 1. Protect main (Settings > Branches > Add branch ruleset, or Rules > Rulesets)
- Target: the default branch (`main`).
- Restrict deletions; block force pushes.
- Require a pull request before merging. Required approvals: 0 if you work alone (GitHub does not let you approve your own pull request), 1 once someone else reviews.
- Require status checks to pass: choose `checks` (the Linux job of `.github/workflows/ci.yml`). Leave `windows` out until it is green, then add it.
- Leave "Bypass list" empty, so the rule also applies to you and to any token an AI tool uses.

## 2. Security (Settings > Code security)
- Secret scanning: on. Push protection: on (blocks a push that contains a key or token).
- Dependabot alerts: on. Dependabot security updates: on (opens pull requests; nothing merges by itself).

## 3. Actions (Settings > Actions > General)
- Workflow permissions: Read repository contents (the workflow asks for more only where it needs it).

## 4. Secrets for screenshots (Settings > Secrets and variables > Actions)
- `SHOT_PASSWORD`: the password of the demo admin the screenshot step signs in with (demo data only, never a real account).
