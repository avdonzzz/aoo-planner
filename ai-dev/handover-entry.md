# Handover entry

Newest first in `ai-dev/HANDOVER.md`. Aim for 15 lines; detail belongs in the code, the tests and the release notes. When the file passes about 300 lines, move the older entries to `HANDOVER-archive.md`.

```
## YYYY-MM-DD - vX.Y.Z
Objective: (the owner's request in one sentence)
Tier: simple / standard / complex / high-risk
Changed: (what a user or admin now sees, 1-3 lines)
Files: (the main ones; "see the pull request" for the rest)
Data and config: (new tables, settings, one-time steps; "none")
Dependencies: ("none" or name==version and SBOM updated)
Tests: (paste the summary line of tools/run_tests.py; say Linux only or Windows)
Review: (reviewer agent / UI review / security review: findings fixed or accepted)
Not verified: (Windows, real integrations, anything assumed)
Open: (what the owner still has to review or decide)
Rollback: (exact steps)
Lesson: (one line if this session taught something reusable; also add it to ai-dev/lessons.md)
```
