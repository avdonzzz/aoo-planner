# AOO battle planner

The alliance's plan for Ark of Osiris in Rise of Kingdoms: teams, roles, five marches for every player, obelisk and outpost orders, and the battle plan drawn on the map.

- **Members** sign in with one shared alliance password and see the plan, the map and their own five marches ("Find my marches").
- **Admins** have their own accounts. They import the roster from the Excel template, edit players, orders and marches, draw rally flags, garrisons, teleports, targets, text, arrows and routes on the map, and manage sign-in.

Every save is a new version (the last 100 are kept and can be restored). Sign-ins, failed sign-ins, saves, uploads and account changes are in Activity.

## Two ways to run it

- **GitHub Pages, free** (`docs/`): no server. The plan is an encrypted file in this repository, opened with a 6-digit alliance PIN. See [GITHUB-PAGES.md](GITHUB-PAGES.md).
- **Flask server** (`app/`): real sign-in with server-side lockout, for a host with a disk. Install steps below.

## Install (Flask server)

Python 3.12. From this folder:

```
python -m venv .venv
.venv\Scripts\activate            (Linux: source .venv/bin/activate)
pip install -r requirements.txt   (offline: pip install --no-index --find-links=wheels -r requirements.txt)
copy .env.example .env            (Linux: cp .env.example .env) and edit it
python manage.py create-admin <your name>
python run.py
```

Open the address it prints, sign in as admin, then **Sign-in > Member password** to open member sign-in. Share that password in alliance chat.

## Reaching it from phones

Members open it on their phones, so the app must be reachable from the internet over HTTPS: a small VPS, or a tunnel to a home or office machine, with a TLS reverse proxy in front. Then set `APP_HTTPS=true` and, behind a proxy, `APP_BEHIND_PROXY=true`. Keep `APP_HOST=127.0.0.1` when the proxy is on the same machine.

## Excel template

`tests/fixtures/AOO_Team_Planner.xlsx` is the template: the Roster sheet (Name, Call name, Team, Building, Troop, Job, Extra note, Power, March 1 to March 5) and the Objectives sheet (order blocks). The import dialog maps columns by header name and lets you correct them. Only `.xlsx`, up to 2 MB, no macros.

## Commands

| Command | What it does |
|---|---|
| `python run.py` | Serve with Waitress (`--dev` for the Flask debug server) |
| `python manage.py create-admin <name>` | Create an admin, or reset its password and unlock it |
| `python manage.py set-member-password` | Set the shared member password |
| `python manage.py admins` | List admin accounts |
| `python tools/run_tests.py` | All tests |
| `python tools/check_repo.py` | Secrets, inline script/style, pins |
