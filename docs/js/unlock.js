/* The lock screen: members unlock with the alliance PIN, admins with the PIN and a GitHub token.
   The PIN is never sent anywhere: it only decrypts the plan in this browser. */
'use strict';
(() => {
  /* never inside another site's frame: Pages cannot send frame-ancestors, so refuse here */
  if (window.top !== window.self) { document.documentElement.textContent = ''; return; }
  const $ = s => document.querySelector(s);
  const MEM = 'aoo-member-pin', ADM = 'aoo-admin', MSG = 'aoo-lock-msg';
  const store = {
    get(k, local) { try { return (local ? localStorage : sessionStorage).getItem(k); } catch (e) { return null; } },
    set(k, v, local) { try { (local ? localStorage : sessionStorage).setItem(k, v); } catch (e) { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* private mode */ } },
  };
  let wrong = 0;

  function say(msg) { const m = $('#lockMsg'); m.textContent = msg || ''; m.hidden = !msg; }
  function busy(btn, on, text) { btn.disabled = on; if (text) btn.textContent = text; }

  function lock(msg) {
    store.del(MEM); store.del(ADM);
    if (msg) store.set(MSG, msg);
    location.reload();
  }

  function start(aoo) {
    window.AOO = Object.assign(aoo, { lock });
    document.body.classList.remove('locked');
    document.body.classList.toggle('can-edit', aoo.role === 'admin');
    $('#lock').hidden = true; $('#app').hidden = false;
    $('#who').textContent = aoo.role === 'admin' ? 'Admin' : 'Member, view only';
    const s = document.createElement('script'); s.src = 'js/planner.js?v=10'; document.body.appendChild(s);
  }

  async function openMember(pin, remember, quiet) {
    const file = await AOOStore.fetchPublished();
    if (!file) { if (!quiet) say('No plan has been published yet. Check back later.'); return false; }
    const plan = await AOOStore.decrypt(file, pin);
    if (!plan) {
      store.del(MEM);
      if (!quiet) { wrong++; say(wrong >= 3 ? 'That PIN is not right. Ask your admin for the current PIN.' : 'That PIN is not right.'); }
      return false;
    }
    store.set(MEM, pin, remember); if (!remember) try { localStorage.removeItem(MEM); } catch (e) { /* */ }
    start({ role: 'viewer', pin });
    return true;
  }

  async function openAdmin(pin, token, quiet) {
    const bad = await AOOStore.checkAdmin(token);
    if (bad) { if (!quiet) say(bad); store.del(ADM); return false; }
    const live = await AOOStore.readAdmin(token);
    if (live.file) {
      if (!(await AOOStore.decrypt(live.file, pin))) { if (!quiet) say('That PIN does not open the published plan.'); store.del(ADM); return false; }
    } else {
      const p = AOOStore.pinProblem(pin);
      if (p) { if (!quiet) say('No plan yet, so this PIN becomes the alliance PIN. ' + p); return false; }
    }
    store.set(ADM, JSON.stringify({ pin, token }));         // this tab only
    start({ role: 'admin', pin, token, sha: live.sha });
    return true;
  }

  $('#memberForm').addEventListener('submit', async e => {
    e.preventDefault(); say('');
    const pin = $('#mpin').value.trim(), btn = $('#memberGo');
    if (!/^[0-9]{6}$/.test(pin)) { say('The PIN is 6 digits.'); return; }
    busy(btn, true, 'Unlocking…');
    try { await openMember(pin, $('#remember').checked); } catch (err) { say(err.message || 'Could not load the plan. Check your connection.'); }
    busy(btn, false, 'View the plan');
  });

  $('#adminForm').addEventListener('submit', async e => {
    e.preventDefault(); say('');
    const pin = $('#apin').value.trim(), token = $('#atok').value.trim(), btn = $('#adminGo');
    if (!/^[0-9]{6}$/.test(pin)) { say('The PIN is 6 digits.'); return; }
    busy(btn, true, 'Checking…');
    try { await openAdmin(pin, token); } catch (err) { say(err.message || 'Could not reach GitHub. Check your connection.'); }
    busy(btn, false, 'Open as admin');
  });

  $('#signout').addEventListener('click', () => lock());

  /* change the PIN: the plan is encrypted again with the new PIN and published */
  $('#chpin').addEventListener('click', () => { $('#np1').value = $('#np2').value = ''; $('#pinMsg').textContent = ''; $('#pinDlg').showModal(); });
  $('#pinCancel').addEventListener('click', () => $('#pinDlg').close());
  $('#pinSave').addEventListener('click', async () => {
    const a = $('#np1').value.trim(), b = $('#np2').value.trim();
    const p = AOOStore.pinProblem(a);
    if (p) { $('#pinMsg').textContent = p; return; }
    if (a !== b) { $('#pinMsg').textContent = 'The two PINs do not match.'; return; }
    $('#pinSave').disabled = true; $('#pinMsg').textContent = 'Publishing…';
    const err = await window.AOO.changePin(a);
    $('#pinSave').disabled = false;
    if (err) { $('#pinMsg').textContent = err; return; }
    store.set(ADM, JSON.stringify({ pin: a, token: window.AOO.token }));
    $('#pinDlg').close();
  });

  /* come back without typing again: members who ticked Remember, admins within the same tab */
  (async () => {
    const msg = store.get(MSG); if (msg) { store.del(MSG); say(msg); }
    try {
      const adm = JSON.parse(store.get(ADM) || 'null');
      if (adm && await openAdmin(adm.pin, adm.token, true)) return;
      const pin = store.get(MEM) || store.get(MEM, true);
      if (pin) { if (await openMember(pin, !!store.get(MEM, true), true)) return; say('The alliance PIN has changed. Enter the new PIN.'); }
    } catch (e) { /* show the lock screen */ }
    $('#lock').hidden = false;
  })();
})();
