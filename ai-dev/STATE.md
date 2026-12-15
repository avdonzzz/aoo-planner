# Current state

One page. Rewrite it at the end of every session; history belongs in `HANDOVER.md`.

Last updated: 2026-12-15

## Where things stand
- Version: 1.0.0 (2026-12-15), first build: sign-in (admin accounts, shared member password), Excel roster import with March 1-5, plan editor, map drawing tools, versions, backup, activity log.
- Production: not deployed. Host not chosen.

## In progress
- Branch `app-1.0.0`, pull request for 1.0.0.

## Next, in order
1. Owner review of the pull request and screenshots.
2. Choose hosting reachable from phones (VPS or tunnel) with HTTPS; then a release package (`app-release`).
3. Ideas from the strategy research not built yet: phase stepper, if-then retake buttons, teleport order per phase.

## Waiting on the owner
- Hosting decision.
- Abbreviation meanings (SA/DA/SoL/SoW, GC) used in the template are still the earlier guess.

## Known red
- `tools/known_failures.txt`. Nothing else may be failing.

## Watch out
- Windows not tested. The map is drawn in `static/js/planner.js` (ported from the claude.ai artifact v2).
- Changing the member password signs every member out (by design).
