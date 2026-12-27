# Current state

One page. Rewrite it at the end of every session; history belongs in `HANDOVER.md`.

Last updated: 2026-12-27

## Where things stand
- Version: 1.0.0 (2026-12-15), first build: sign-in (admin accounts, shared member password), Excel roster import with March 1-5, plan editor, map drawing tools, versions, backup, activity log.
- 2026-12-15: owner chose free GitHub Pages hosting with a 6-digit member PIN (static build in `docs/`, see GITHUB-PAGES.md). Accepted: public repo, PIN-encrypted plan can be brute-forced offline. The Flask app stays for a server host later.
- Production: not deployed. Owner must make the repo public and turn on Pages from main /docs.

## In progress
- Branch `lineup-teleports`: teleport waves from roster stars and TP times; spawn switch keeps teams at their buildings. Pull request open.

## Next, in order
1. Owner imports the 27 Dec lineup file and publishes (admin sets the spawn).
2. Admin overrides from the proposal: drag arrow ends, swap the defender, reorder teleports.

## Waiting on the owner
- Abbreviation meanings (SA/DA/SoL/SoW, GC) used in the template are still the earlier guess.

## Known red
- `tools/known_failures.txt`. Nothing else may be failing.

## Watch out
- Windows not tested. The map is drawn in `static/js/planner.js`; `docs/js/planner.js` is a copy with GitHub storage instead of the API. A map or board change must be made in both.
- Changing the member password signs every member out (by design).
