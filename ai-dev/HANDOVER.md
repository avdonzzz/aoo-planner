# Handover

Newest first. Template: `handover-entry.md`.

## 2026-12-27 - Teleports from the roster, spawn switch keeps buildings
Objective: owner sent a new lineup ("update the player list and the phases move", "update the planner"); spawn is set by the admin by hand.
Tier: standard (front-end logic only; no plan-field, sign-in or storage change).
Changed (both copies): Teleport order follows the roster when it says so: a * in the name = first teleport (wave 1), "TP 48:50" in the note or job = a wave at that battle-clock time (latest first), others "when a teleport slot opens"; without stars or times the 8 + 2 every 5 minutes rule stays. March words: the place named first wins, "mid" means the Ark. Switching spawn keeps each lane's players at their building (Left and Right swap). Assets ?v=12.
Data and config: none. The lineup itself is an Excel file in the project folder (not in git: real names), imported and published by the admin.
Tests: run_tests 60 passed; check_repo ok; pages e2e all passed (3 new checks). Linux only.
Not verified: real phones; the battle-clock meaning of the TP times (taken as countdown, latest first).
Rollback: revert the pull request.

## 2026-12-15 - New design: screens, automatic moves, teleport order
Objective: owner: "Now build the proposed new design" (proposal doc H8AkAbW7TuazrCSGtm5F88; owner rules: phase 3 all lanes to the Ark, outer lanes leave 1 defender; teleports 8 on the first obelisk then 2 every 5 min).
Tier: standard (screens and front-end logic only; no sign-in, storage or plan-field change).
Changed (both copies): four screens My plan / Map / Lanes / Edit (Edit admin only), bottom bar on phones. My plan: type your name once (remembered on the phone), card with lane, building, role, teleport wave and slot, phase 3 job, five marches with their target. Map: Moves Off/1/2/3/All draws each lane's route (P1 nearest obelisk or our outpost, outer lanes first, no duplicates; P2 lane building with TP ring; P3 Ark, outer-lane defender = garrison lead else lowest power); "Show my marches" draws a player's marches parsed from words. Teleport order card. Building labels "A3 Sky Altar (SA)". Lane warnings only for admins, as the Edit checklist. Drawing tools folded under "Draw on the map". Assets ?v=11.
Files: docs/js/planner.js, static/js/planner.js, docs/index.html, templates/planner.html, both app.css, tests/e2e/pages_e2e.js.
Data and config: none (all derived from the existing plan). Dependencies: none.
Tests: run_tests 60 passed; check_repo ok; pages e2e all passed (13 new checks: screens, Edit checks, teleport waves, phase arrows, defender, My plan, remembered player). Flask copy rendered as admin at 1366 and 390 px, no script errors. Linux only.
Not verified: Windows; real phones; march words other than the template's (SA/DA/SoW/SoL/Ark/Obelisk/Outpost/enemy/join rally X).
Review: reviewer agent, ready after fixes; fixed: crash for a non-lane team named "outer", guard for a missing first target, plain-object lane lookup, stale comment. Accepted: Outpost and no-team players get teleport slots and "go to the Ark" (owner to confirm); "garrison" matched loosely as before.
Open: admin overrides (drag arrow ends, swap defender, reorder teleports) need new plan fields; wave 1 make-up and phase 1 targets are the proposal's guess.
Rollback: revert the pull request.

## 2026-12-15 - Phone: lane tabs
Objective: owner asked for a phone display mode; chose "Lane tabs, one lane at a time" (decision card).
Changed (both copies): at 700 px and below a sticky tab bar above the board lists each lane/team with its joining count plus All; only the picked lane is shown (CSS class ph-hide). Wider screens unchanged. Assets ?v=10.
Tests: run_tests 60 passed; pages e2e all passed (3 new phone checks). Page height at 390 px dropped from about 7,600 to 5,000 px.

## 2026-12-15 - Admin moves a player to another lane
Objective: owner: "for admin, able to make the user card move to different lane".
Changed (both copies): press and hold a card opens a move bar at the bottom with one button per lane/team plus Cancel; with a mouse, cards can be dragged onto a lane box; player dialog label "Lane or team". Assets ?v=8.
Tests: run_tests 60 passed; pages e2e all passed (3 new: hold shows bar, bar moves, drag and drop moves).
Then (owner): "Add player" button at the bottom of each lane box (new player in that lane, dialog opens; closing without Save adds nobody) and "Remove player" in the move bar (Undo brings back). e2e +3 checks. Assets ?v=9.

## 2026-12-15 - Lanes show on the live site
Objective: owner said the live site was "still not updated" after PR 5. Pages had deployed fine (build for 3a4df59 and 8fb74ea succeeded); the published plan still used Life/Desert/War/Sky, so the map drew no lanes until an admin pressed the switch, and phones may cache js for 10 min.
Changed: docs cleanPlan maps the old team names to lanes on every load (members see lanes at once); Excel import maps them too (both copies); script and css URLs carry ?v=5 so phones fetch the new files.
Tests: run_tests 60 passed; pages e2e 23 checks all passed (new: an old published plan opens as four lanes for members).
Then owner corrected the lanes (15 Dec): a lane is the area of one of OUR buildings, not a route to the enemy. Iset: Left outer SA, Left inner SoW, Right inner DA, Right outer SoL. Seth: Left outer SoL, Left inner DA, Right inner SoW, Right outer SA (LANEB in planner.js). Map draws spawn-to-building band + zone with the lane badge under the building. Correction: Iset's buildings are the diagonal west Sky Altar, SoW (548,742), Desert Altar (1080,463), north SoL (1354,255); Seth's the mirror (life/desert tags swapped in BLD). Assets ?v=7. Old team names map by the building they held for the plan's spawn (Iset: Sky to Left outer, War to Left inner, Desert to Right inner, Life to Right outer). Assets ?v=6.

## 2026-12-15 - Teams become 4 lanes
Objective: owner: "the 4 teams are wrong, 4 lanes. Left side and right side, inner and outer lane" (all four team badges sat on our half).
Tier: standard. Changed both copies (docs/ and static/ + templates): default teams Left outer, Left inner, Right inner, Right outer (+ Outpost, Substitute); map draws four lane bands Iset to Seth (two per half, inner by the middle, outer along the edge) with a lane badge each; Left/Right as seen from our spawn facing the enemy, so they swap with the spawn. Plans still using Life/Desert/War/Sky show an admin bar "Switch to 4 lanes" (Life to Left outer, Desert to Left inner, War to Right inner, Sky to Right outer; drawings recoloured). app/plan_model.py DEFAULT_TEAMS. Project Excel template renamed (backup /tmp only); test fixture kept old names to test the switch.
Tests: run_tests 60 passed; pages e2e 23 checks all passed (3 new). Screenshots Linux Chrome.
Open: owner to confirm the left/right orientation and which old team goes to which lane. Rollback: revert the PR.

## 2026-12-15 - Card and map contrast
Objective: cards, icons and words easier to read (owner: "the cards icon and word contrast is hard to read").
Tier: simple/standard (screen only). Changed both copies: docs/ and static/ planner.js + app.css.
Changed: darker muted text (light #4f4532, dark #cfc8b6); role and power in ink colour; march chips bold with a dark number badge, empty slots dashed (no opacity), "Marches not set yet" when none; card border; disabled buttons .7; map labels scale with zoom (bigger on phones, short names when zoomed out), bolder label text and team badges; zoom/Fit/resize redraw.
Tests: run_tests 60 passed; check_repo ok; pages e2e all passed. Screenshots light/dark before/after (Linux only, Chrome).
Not verified: Windows, iPhone Safari. Rollback: revert the PR.

## 2026-12-15 - Pages 1.0.0 (docs/)
Objective: host for free on GitHub; members unlock with a PIN instead of a password (owner, 2026-12-15).
Tier: high-risk (sign-in change); owner chose the GitHub Pages option knowing the PIN-encrypted file can be brute-forced offline.
Changed: docs/ static site: lock screen (member PIN, admin PIN + GitHub token), planner with Publish, Change PIN, Excel import in the browser.
Files: docs/index.html, docs/js/{unlock,store,planner,xlsx-lite}.js, docs/config.json, GITHUB-PAGES.md, tests/test_pages_static.py, tests/e2e/pages_e2e.js.
Data and config: docs/plan.enc.json created by the first Publish. Owner turns on Pages (main, /docs).
Dependencies: none (own xlsx reader with DecompressionStream and DOMParser; WebCrypto).
Tests: run_tests `60 tests passed` (Linux only); `node tests/e2e/pages_e2e.js` against a fake GitHub API: 20 checks, all passed (unlock, wrong PIN, encrypted file, import, conflict, Change PIN, damaged Excel, 390 px).
Review: reviewer agent, ready after fixes. Fixed: Change PIN only counts after a successful publish and is refused with unpublished changes; Keep-mine checks the PIN still opens the live plan; plan limits ported to the browser (cleanPlan) on load, draft and publish; xlsx reader bounds, sheet and size caps; damaged file messages; frame-busting. Accepted: no frame-ancestors header on Pages (JS check instead); token check uses the user's rights, a read-only token fails at Publish with GitHub's message.
Not verified: real GitHub Pages cache timing; real tokens; Safari/iPhone.
Open: owner setup steps in GITHUB-PAGES.md.
Rollback: turn Pages off, or revert the pull request; the Flask app is unchanged.
Lesson: a short PIN is only safe behind a server that limits guesses.

## 2026-12-15 - v1.0.0
Objective: turn the AOO planner page into a web app with its own login: admins upload and edit, members only view.
Tier: complex (new app) with a high-risk first slice; plan approved by the owner 2026-12-15 (one shared member password, own admin accounts).
Changed: sign-in page (member password, admin account), planner page served from the server, Sign-in settings, History (restore, backup, restore from file), Activity.
Files: app/ (auth, security, planner, admin, importer, plan_model, db), templates/, static/, run.py, manage.py.
Data and config: new SQLite file instance/aoo.db, instance/secret_key; .env from .env.example.
Dependencies: Flask==3.1.3, waitress==3.0.2, openpyxl==3.1.5 (same pins as the platform's other services).
Tests: `1 suites: 1 pass, 0 fail, 0 error, 0 known failure. 54 tests passed.` check_repo all ok. Linux only. Browser run (Chrome, Playwright): admin import + rally/route/arrow saved, member sees 3 drawings, 390 px no sideways scroll, no console or CSP errors, two-admin conflict dialog works.
Review: reviewer agent, ready after fixes. Fixed: idle timeout kept alive by the 30 s check (now passive, plus a max session age), alliance-wide pause after 60 wrong member passwords, conflict no longer drops edits (keep mine / load theirs, Esc blocked, beforeunload), failed saves retry, version check and insert in one transaction, saved plan returned cleaned, password-change attempts limited. Accepted (low): cookie sessions stay valid after sign-out until idle/max age; anyone who knows an admin username can lock that account for 15 min; zip size check trusts declared sizes.
Not verified: Windows; a real HTTPS front end; phones other than a 390 px Chrome viewport.
Open: hosting decision.
Rollback: new app, nothing deployed; do not deploy, or revert the pull request.
Lesson: none yet.
