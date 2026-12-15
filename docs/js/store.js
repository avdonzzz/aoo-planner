/* Where the plan lives on GitHub Pages: one encrypted file, docs/plan.enc.json, in this repository.
   Members read it from the Pages site and unlock it with the alliance PIN (AES-GCM, key from PBKDF2).
   Admins write it through the GitHub API with their own token; GitHub refuses a write without one. */
'use strict';
window.AOOStore = (() => {
  const ITER = 600000;
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const utf8 = new TextEncoder(), dec = new TextDecoder();
  let cfg = null;

  async function config() {
    if (!cfg) {
      const r = await fetch('config.json', { cache: 'no-store' });
      if (!r.ok) throw new Error('config.json is missing.');
      cfg = await r.json();
    }
    return cfg;
  }

  async function keyFrom(pin, salt, iter) {
    const base = await crypto.subtle.importKey('raw', utf8.encode(pin), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base,
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function encrypt(plan, pin) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await keyFrom(pin, salt, ITER);
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf8.encode(JSON.stringify(plan))));
    return { app: 'aoo-planner', v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(data),
             saved_at: new Date().toISOString() };
  }

  /* returns the plan, or null when the PIN is wrong */
  async function decrypt(file, pin) {
    if (!file || file.app !== 'aoo-planner' || file.v !== 1) throw new Error('The plan file is not a planner file.');
    const iter = Math.min(Math.max(+file.iter || ITER, 100000), 5000000);
    let salt, iv, data;
    try { salt = unb64(file.salt); iv = unb64(file.iv); data = unb64(file.data); }
    catch (e) { throw new Error('The plan file is damaged.'); }
    if (salt.length !== 16 || iv.length !== 12) throw new Error('The plan file is damaged.');
    const key = await keyFrom(pin, salt, iter);
    try {
      return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)));
    } catch (e) { return null; }
  }

  /* members: the published file from the Pages site (no token, no API limits) */
  async function fetchPublished() {
    const c = await config();
    const r = await fetch(c.file + '?t=' + Date.now(), { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('Could not load the plan (' + r.status + ').');
    return r.json();
  }

  /* admins: through the API, which is never behind the Pages cache */
  async function gh(token, method, path, body) {
    const c = await config();
    const r = await fetch(`https://api.github.com/repos/${c.owner}/${c.repo}${path}`, {
      method, cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28',
                 ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    let data = {}; try { data = await r.json(); } catch (e) { /* empty body */ }
    return { ok: r.ok, status: r.status, data };
  }

  async function checkAdmin(token) {
    const r = await gh(token, 'GET', '');
    if (r.status === 401) return 'That GitHub token is not valid or has expired.';
    if (!r.ok) return 'GitHub refused the token (' + r.status + '). It needs access to this repository.';
    if (!r.data.permissions || !r.data.permissions.push) return 'That token can read this repository but cannot change it. Give it Contents: read and write.';
    return '';
  }

  async function readAdmin(token) {
    const c = await config();
    const r = await gh(token, 'GET', `/contents/${c.path}?ref=${encodeURIComponent(c.branch)}`);
    if (r.status === 404) return { file: null, sha: null };
    if (!r.ok) throw new Error('GitHub refused to read the plan (' + r.status + ').');
    const text = dec.decode(unb64(r.data.content.replace(/\n/g, '')));
    return { file: JSON.parse(text), sha: r.data.sha };
  }

  /* 'conflict' when someone else published since sha */
  async function publish(token, file, sha, message) {
    const c = await config();
    const body = { message: message || 'Update AOO plan', branch: c.branch,
                   content: b64(utf8.encode(JSON.stringify(file, null, 1))) };
    if (sha) body.sha = sha;
    const r = await gh(token, 'PUT', `/contents/${c.path}`, body);
    if (r.status === 409 || (r.status === 422 && /sha/i.test(r.data.message || ''))) return { conflict: true };
    if (!r.ok) throw new Error('GitHub refused the save (' + r.status + (r.data.message ? ': ' + r.data.message : '') + ').');
    return { sha: r.data.content.sha };
  }

  const WEAK = new Set(['123456', '654321', '123123', '112233', '121212', '111222', '000111', '012345', '098765']);
  function pinProblem(pin) {
    if (!/^[0-9]{6}$/.test(pin)) return 'The PIN must be exactly 6 digits.';
    if (new Set(pin).size === 1 || WEAK.has(pin)) return 'Pick a PIN that is not an easy pattern like 111111 or 123456.';
    return '';
  }

  return { pinProblem, config, encrypt, decrypt, fetchPublished, checkAdmin, readAdmin, publish };
})();
