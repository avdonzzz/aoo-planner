/* Reads the cell values of an .xlsx workbook in the browser, with no library.
   An .xlsx file is a zip of XML parts; this reads the zip directory, inflates each part with the
   browser's DecompressionStream and parses the XML with DOMParser. Formulas are not run: the values
   Excel saved are used. Limits keep a crafted file from using too much memory. */
'use strict';
window.XlsxLite = (() => {
  const MAX_PART = 30 * 1024 * 1024, MAX_TOTAL = 60 * 1024 * 1024, MAX_ROWS = 410, MAX_COLS = 40, MAX_CELL = 200, MAX_SHEETS = 20, MAX_ENTRIES = 2000;

  function readZip(buf) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('That is not an Excel .xlsx file.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const bad = () => new Error('That workbook is damaged.');
    if (count > MAX_ENTRIES) throw new Error('That workbook has too many parts.');
    const files = {};
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (p + 46 > buf.byteLength || dv.getUint32(p, true) !== 0x02014b50) throw bad();
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      if (p + 46 + nlen > buf.byteLength || local + 30 > buf.byteLength) throw bad();
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      const lnlen = dv.getUint16(local + 26, true), lelen = dv.getUint16(local + 28, true);
      const start = local + 30 + lnlen + lelen;
      if (start + csize > buf.byteLength) throw bad();
      files[name] = { method, csize, usize, data: u8.subarray(start, start + csize) };
      p += 46 + nlen + elen + clen;
    }
    if (Object.keys(files).some(k => /vbaproject\.bin$/i.test(k))) throw new Error('Workbooks with macros are not accepted. Save it as a plain .xlsx file.');
    return files;
  }

  let inflated = 0;
  async function inflate(f) {
    if (f.method === 0) return f.data;
    if (f.method !== 8) throw new Error('That workbook uses an unsupported compression.');
    const stream = new Blob([f.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const chunks = []; let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length; inflated += value.length;
      if (total > MAX_PART || inflated > MAX_TOTAL) { reader.cancel(); throw new Error('That workbook is too large once unpacked.'); }
      chunks.push(value);
    }
    const out = new Uint8Array(total); let o = 0;
    chunks.forEach(c => { out.set(c, o); o += c.length; });
    return out;
  }

  const parsed = new Map();
  async function xml(files, path) {
    if (parsed.has(path)) return parsed.get(path);
    const f = files[path];
    if (!f) return null;
    const text = new TextDecoder().decode(await inflate(f));
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('That workbook is damaged.');
    parsed.set(path, doc);
    return doc;
  }

  const byTag = (el, tag) => Array.from(el.getElementsByTagNameNS('*', tag));
  const colIndex = ref => { let n = 0; for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  const textOf = el => byTag(el, 't').map(t => t.textContent).join('');

  async function read(buf) {
    inflated = 0; parsed.clear();
    const files = readZip(buf);
    if (!files['[Content_Types].xml'] || !files['xl/workbook.xml']) throw new Error('That is not an Excel .xlsx file.');
    const wb = await xml(files, 'xl/workbook.xml');
    const rels = await xml(files, 'xl/_rels/workbook.xml.rels');
    const target = {};
    if (rels) byTag(rels, 'Relationship').forEach(r => { target[r.getAttribute('Id')] = r.getAttribute('Target'); });
    const sstDoc = await xml(files, 'xl/sharedStrings.xml');
    const sst = sstDoc ? byTag(sstDoc, 'si').map(textOf) : [];
    const sheets = [];
    const list = byTag(wb, 'sheet');
    if (list.length > MAX_SHEETS) throw new Error('That workbook has too many sheets.');
    for (const s of list) {
      const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      let t = target[rid] || '';
      t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
      const doc = await xml(files, t);
      const rows = [];
      if (doc) {
        for (const row of byTag(doc, 'row')) {
          const r = (+row.getAttribute('r') || rows.length + 1) - 1;
          if (r >= MAX_ROWS) break;
          const out = [];
          byTag(row, 'c').forEach((c, k) => {
            const ci = c.getAttribute('r') ? colIndex(c.getAttribute('r')) : k;
            if (ci >= MAX_COLS) return;
            const type = c.getAttribute('t'), v = byTag(c, 'v')[0];
            let val = '';
            if (type === 's') val = sst[+(v && v.textContent)] ?? '';
            else if (type === 'inlineStr') val = textOf(c);
            else if (type === 'b') val = v && v.textContent === '1' ? 'yes' : 'no';
            else if (v) { const num = Number(v.textContent); val = type === 'str' || type === 'e' || isNaN(num) ? v.textContent : num; }
            if (typeof val === 'string') val = val.replace(/\0/g, '').trim().slice(0, MAX_CELL);
            out[ci] = val;
          });
          for (let i = 0; i < out.length; i++) if (out[i] === undefined) out[i] = '';
          rows[r] = out;
        }
      }
      for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
      sheets.push({ name: s.getAttribute('name') || 'Sheet', rows });
    }
    return sheets;
  }

  /* the roster sheet and the order blocks of the Objectives sheet, as the import dialog expects them */
  function orders(rows) {
    const out = []; let cur = null;
    rows.forEach((r, i) => {
      const c = r.map(x => String(x).trim()); const filled = c.filter(Boolean);
      if (i > 1 && filled.length === 1 && c[0] && !/^(yellow|pick|obelisk plan)/i.test(c[0])) { cur = { title: c[0].slice(0, 80), lines: [], head: null }; out.push(cur); return; }
      if (!cur || !filled.length) return;
      if (!cur.head) { cur.head = c; return; }
      const auto = cur.head.findIndex(h => /line|auto/i.test(h)); let line = auto >= 0 ? c[auto] || '' : '';
      if (!line) { const parts = c.filter((x, j) => x && j !== auto); if (!parts.length) return; line = parts[0] + (parts.length > 1 ? ' - ' + parts.slice(1).join(' ') : ''); }
      if (cur.lines.length < 40) cur.lines.push(line.slice(0, 200));
    });
    return out.filter(o => o.lines.length).map(o => ({ title: o.title, lines: o.lines })).slice(0, 50);
  }

  async function roster(buf) {
    let sheets;
    try { sheets = await read(buf); }
    catch (e) { throw (e instanceof RangeError || e instanceof TypeError) ? new Error('That workbook is damaged.') : e; }
    if (!sheets.length) throw new Error('That workbook has no sheets.');
    const sh = sheets.find(s => /roster/i.test(s.name)) || sheets[0];
    const rows = sh.rows;
    let h = rows.findIndex(r => r.some(x => /^name/i.test(String(x).trim())));
    if (h < 0) h = rows.findIndex(r => r.filter(x => String(x).trim()).length >= 2);
    if (h < 0) throw new Error('No header row found. Use the AOO Excel template, or any sheet with a Name header.');
    const heads = rows[h].map((x, i) => String(x).trim().slice(0, 60) || 'Column ' + (i + 1));
    const body = rows.slice(h + 1).filter(r => r.some(x => String(x).trim())).slice(0, 400)
      .map(r => heads.map((_, i) => r[i] ?? ''));
    const obj = sheets.find(s => /objective|order/i.test(s.name));
    return { sheet: sh.name.slice(0, 60), heads, rows: body, orders: obj ? orders(obj.rows) : [] };
  }

  return { read, roster };
})();
