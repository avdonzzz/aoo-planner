"""Reads the AOO Excel template (or any sheet with a Name header) into rows the browser maps to fields.

The file is read in memory, read-only, with cached values only: no macros, no formulas are run, and the
file is never stored. Sizes are capped so a crafted workbook cannot exhaust memory."""
import io
import re
import zipfile

MAX_ROWS = 400
MAX_COLS = 40
MAX_CELL = 200
MAX_UNZIPPED = 30 * 1024 * 1024


class ImportError_(ValueError):
    pass


def _cell(v):
    if v is None:
        return ""
    if isinstance(v, bool):
        return "yes" if v else "no"
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    if isinstance(v, (int, float)):
        return v
    return str(v).replace("\x00", "").strip()[:MAX_CELL]


def _sheet_rows(ws):
    rows = []
    for i, r in enumerate(ws.iter_rows(values_only=True, max_col=MAX_COLS)):
        if i >= MAX_ROWS + 10:
            break
        rows.append([_cell(c) for c in r])
    return rows


def _check_zip(data):
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise ImportError_("That is not an Excel .xlsx file.")
    total = 0
    for info in zf.infolist():
        total += info.file_size
        if total > MAX_UNZIPPED:
            raise ImportError_("That workbook is too large once unpacked.")
        if info.filename.lower().endswith("vbaproject.bin"):
            raise ImportError_("Workbooks with macros are not accepted. Save it as a plain .xlsx file.")
    if "[Content_Types].xml" not in zf.namelist():
        raise ImportError_("That is not an Excel .xlsx file.")


def _orders(rows):
    """Order blocks on the Objectives sheet: a title row, a header row, then one line per row."""
    out, cur = [], None
    for i, r in enumerate(rows):
        c = [str(x).strip() for x in r]
        filled = [x for x in c if x]
        if i > 1 and len(filled) == 1 and c and c[0] and not re.match(r"^(yellow|pick|obelisk plan)", c[0], re.I):
            cur = {"title": c[0][:80], "lines": [], "head": None}
            out.append(cur)
            continue
        if not cur or not filled:
            continue
        if cur["head"] is None:
            cur["head"] = c
            continue
        auto = next((j for j, h in enumerate(cur["head"]) if re.search(r"line|auto", h, re.I)), -1)
        line = c[auto] if 0 <= auto < len(c) else ""
        if not line:
            parts = [x for j, x in enumerate(c) if x and j != auto]
            if not parts:
                continue
            line = parts[0] + (" - " + " ".join(parts[1:]) if len(parts) > 1 else "")
        if len(cur["lines"]) < 40:
            cur["lines"].append(line[:200])
    return [{"title": o["title"], "lines": o["lines"]} for o in out if o["lines"]][:50]


def read_workbook(data):
    from openpyxl import load_workbook
    _check_zip(data)
    try:
        wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True, keep_links=False)
    except Exception:
        raise ImportError_("Could not read that workbook. Save it again in Excel as .xlsx and retry.")
    try:
        names = wb.sheetnames
        sheet = next((n for n in names if re.search(r"roster", n, re.I)), names[0])
        rows = _sheet_rows(wb[sheet])
        head = next((i for i, r in enumerate(rows) if any(re.match(r"^name", str(x).strip(), re.I) for x in r)), -1)
        if head < 0:
            head = next((i for i, r in enumerate(rows) if sum(1 for x in r if str(x).strip()) >= 2), -1)
        if head < 0:
            raise ImportError_("No header row found. Use the AOO Excel template, or any sheet with a Name header.")
        heads = [str(x).strip()[:60] or f"Column {i + 1}" for i, x in enumerate(rows[head])]
        body = [r[:len(heads)] + [""] * (len(heads) - len(r)) for r in rows[head + 1:]
                if any(str(x).strip() for x in r)][:MAX_ROWS]
        obj = next((n for n in names if re.search(r"objective|order", n, re.I)), None)
        orders = _orders(_sheet_rows(wb[obj])) if obj else []
    finally:
        wb.close()
    return {"sheet": sheet[:60], "heads": heads, "rows": body, "orders": orders}
