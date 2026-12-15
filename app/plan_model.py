"""The plan document: what it may hold, and how to clean what the browser sends.

The browser keeps the same shape as the original planner page (v2). The server keeps only known fields,
of known types, within size limits, so a stored plan can never grow without bound or carry unexpected data.
"""
import re

MAX_PLAYERS = 200
MAX_TEAMS = 20
MAX_ORDERS = 50
MAX_ORDER_LINES = 40
MAX_MARKS = 400
MAX_ROUTE_POINTS = 60
MARCHES = 5
MARK_KINDS = {"rally", "garrison", "teleport", "target", "text"}
LINE_KINDS = {"arrow", "route"}
COORD = 6000.0
ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,40}$")

DEFAULT_TEAMS = ["Left outer", "Left inner", "Right inner", "Right outer", "Outpost", "Substitute"]


class PlanError(ValueError):
    pass


def _s(v, n):
    if v is None:
        return ""
    if isinstance(v, bool):
        return ""
    if isinstance(v, (int, float)):
        v = str(v)
    if not isinstance(v, str):
        return ""
    v = v.replace("\x00", "").strip()
    return v[:n]


def _num(v, lo, hi):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise PlanError("a number on the map is not valid")
    if v != v or v < lo or v > hi:          # NaN or out of range
        raise PlanError("a point on the map is out of range")
    return round(float(v), 1)


def _power(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v:
        return 0
    return int(max(0, min(v, 10 ** 12)))


def clean_plan(d):
    if not isinstance(d, dict):
        raise PlanError("the plan is not an object")
    teams = d.get("teams")
    if not isinstance(teams, list):
        teams = DEFAULT_TEAMS
    teams = [t for t in (_s(x, 40) for x in teams[:MAX_TEAMS]) if t]
    seen = set()
    teams = [t for t in teams if not (t in seen or seen.add(t))]

    players = d.get("players") or []
    if not isinstance(players, list):
        raise PlanError("players must be a list")
    if len(players) > MAX_PLAYERS:
        raise PlanError(f"a plan holds at most {MAX_PLAYERS} players")
    out_players = []
    for i, p in enumerate(players):
        if not isinstance(p, dict):
            raise PlanError("a player is not valid")
        pid = p.get("id") if isinstance(p.get("id"), str) and ID_RE.match(p.get("id")) else f"p{i}"
        marches = p.get("marches") if isinstance(p.get("marches"), list) else []
        out_players.append({
            "id": pid,
            "name": _s(p.get("name"), 80) or "Unnamed",
            "call": _s(p.get("call"), 40),
            "team": _s(p.get("team"), 40),
            "building": _s(p.get("building"), 40),
            "troop": _s(p.get("troop"), 30),
            "job": _s(p.get("job"), 40),
            "note": _s(p.get("note"), 200),
            "power": _power(p.get("power")),
            "present": p.get("present") is not False,
            "marches": [_s(marches[j] if j < len(marches) else "", 120) for j in range(MARCHES)],
        })

    orders = d.get("orders") or []
    if not isinstance(orders, list) or len(orders) > MAX_ORDERS:
        raise PlanError(f"a plan holds at most {MAX_ORDERS} orders")
    out_orders = []
    for o in orders:
        if not isinstance(o, dict):
            raise PlanError("an order is not valid")
        lines = o.get("lines") if isinstance(o.get("lines"), list) else []
        out_orders.append({"title": _s(o.get("title"), 80) or "Order",
                           "lines": [x for x in (_s(l, 200) for l in lines[:MAX_ORDER_LINES]) if x]})

    marks = d.get("marks") or []
    if not isinstance(marks, list) or len(marks) > MAX_MARKS:
        raise PlanError(f"the map holds at most {MAX_MARKS} drawings")
    out_marks = []
    for m in marks:
        if not isinstance(m, dict):
            raise PlanError("a map drawing is not valid")
        base = {"color": _s(m.get("color"), 20), "label": _s(m.get("label"), 60)}
        if m.get("t") == "mark" and m.get("kind") in MARK_KINDS:
            out_marks.append({"t": "mark", "kind": m["kind"], "x": _num(m.get("x"), -COORD, COORD),
                              "y": _num(m.get("y"), -COORD, COORD), **base})
        elif m.get("t") in LINE_KINDS:
            pts = m.get("pts")
            if not isinstance(pts, list) or not 2 <= len(pts) <= MAX_ROUTE_POINTS:
                raise PlanError("an arrow or route needs 2 to 60 points")
            clean_pts = []
            for p in pts:
                if not isinstance(p, list) or len(p) != 2:
                    raise PlanError("a route point is not valid")
                clean_pts.append([_num(p[0], -COORD, COORD), _num(p[1], -COORD, COORD)])
            out_marks.append({"t": m["t"], "pts": clean_pts, **base})
        else:
            raise PlanError("a map drawing has an unknown type")

    return {
        "v": 2,
        "spawn": "seth" if d.get("spawn") == "seth" else "iset",
        "teams": teams or list(DEFAULT_TEAMS),
        "players": out_players,
        "orders": out_orders,
        "marks": out_marks,
    }
