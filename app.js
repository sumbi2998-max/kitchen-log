{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad = n => String(n).padStart(2, '0');
const localDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const localDT = d => localDate(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());

let S = { names: [], me: '', currency: 'EUR', budget: null, start: null };
let meals = [], shops = [], checks = [];
const cur = () => ({ EUR: '€', GBP: '£', USD: '$', INR: '₹', CHF: 'CHF ' })[S.currency] || '€';
const money = v => cur() + (Math.round((+v || 0) * 100) / 100).toFixed(2).replace(/\.00$/, '');

// ---------- chips ----------
function chips(el, opts, sel, multi) {
  el.innerHTML = opts.map(o => `<button type="button" aria-pressed="${multi ? sel.includes(o) : sel === o}" data-v="${esc(o)}">${esc(o)}</button>`).join('');
}
function bindChips(el, multi) {
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (multi) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    else for (const x of el.children) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    el.dispatchEvent(new Event('change'));
  });
}
const picked = el => [...el.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.v);
bindChips($('mWho'), true);
['mType', 'mSrc', 'mFeel', 'mAgain', 'sKind', 'cWho', 'hMe'].forEach(id => bindChips($(id), false));

function say(id, t, err) {
  const m = $(id); m.textContent = t; m.classList.toggle('err', !!err);
  if (!err) setTimeout(() => { if (m.textContent === t) m.textContent = ''; }, 5000);
}

// ---------- tabs ----------
const tabs = [...document.querySelectorAll('nav button')];
function show(t) {
  if (!tabs.some(b => b.dataset.t === t)) t = 'meal';
  tabs.forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  document.querySelectorAll('main section').forEach(s => s.classList.toggle('on', s.id === t));
  scrollTo(0, 0);
}
tabs.forEach(b => b.addEventListener('click', () => { show(b.dataset.t); history.replaceState(null, '', '#' + b.dataset.t); }));
addEventListener('hashchange', () => show(location.hash.slice(1)));
$('dueGo').addEventListener('click', () => show('check'));
$('setupGo').addEventListener('click', () => show('home'));
$('bakGo').addEventListener('click', () => { show('home'); exportJson(); });

// ---------- people ----------
const names = () => S.names.length ? S.names : ['Me'];
function renderPeople() {
  const n = names(), me = n.includes(S.me) ? S.me : n[0];
  chips($('mWho'), n, [me], true);
  chips($('cWho'), n, me);
  chips($('hMe'), n, S.me);
  $('hNames').value = S.names.join(', ');
  $('hCur').value = S.currency;
  $('hBudget').value = S.budget ?? '';
}

// ---------- meal ----------
const guessType = d => { const h = d.getHours(); return h < 11 ? 'Breakfast' : h < 16 ? 'Lunch' : h < 22 ? 'Dinner' : 'Snack'; };
function resetMeal() {
  const now = new Date();
  $('mWhen').value = localDT(now);
  chips($('mType'), TYPES, guessType(now));
  chips($('mSrc'), SRCS, '');
  chips($('mFeel'), FEEL, '');
  for (const b of $('mAgain').children) b.setAttribute('aria-pressed', 'false');
  $('mWhat').value = ''; $('mCost').value = '';
}
$('mSave').addEventListener('click', async () => {
  const what = $('mWhat').value.trim();
  if (!what) return say('mMsg', 'Say what you ate first.', 1);
  const when = $('mWhen').value ? new Date($('mWhen').value) : new Date();
  const again = picked($('mAgain'))[0];
  const rec = {
    id: Store.uid(), who: picked($('mWho')), type: picked($('mType'))[0] || '', source: picked($('mSrc'))[0] || '', what,
    cost: $('mCost').value ? +$('mCost').value : null, again: again ? +again : null, feel: picked($('mFeel'))[0] || '',
    at: when.getTime(), day: localDate(when), by: S.me || '', created: Date.now(), synced: false
  };
  try { await Store.put('meals', rec); say('mMsg', 'Saved. Thanks!'); resetMeal(); renderPeople(); await load(); Sync.run(); }
  catch (e) { say('mMsg', 'Could not save: ' + e.message, 1); }
});

// ---------- receipts ----------
let photo = null;
function itemRow(it = {}) {
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><input aria-label="Item" class="i-n"></td><td class="c"><select aria-label="Category" class="i-c">${CATS.map(c => `<option>${c}</option>`).join('')}</select></td><td class="n"><input aria-label="Price" class="i-p" type="number" inputmode="decimal" step="0.01"></td><td class="s"><input type="checkbox" aria-label="Staple" class="i-s"></td><td class="x"><button type="button" aria-label="Remove item">×</button></td>`;
  tr.querySelector('.i-n').value = it.name || '';
  tr.querySelector('.i-c').value = CATS.includes(it.category) ? it.category : 'Other';
  tr.querySelector('.i-p').value = it.price ?? '';
  tr.querySelector('.i-s').checked = !!it.staple;
  tr.querySelector('button').addEventListener('click', () => tr.remove());
  tr.querySelector('.i-n').addEventListener('change', e => { const c = Receipt.category(e.target.value); if (c !== 'Other') tr.querySelector('.i-c').value = c; });
  $('sItems').appendChild(tr);
}
$('sAdd').addEventListener('click', () => itemRow());
$('sPhoto').addEventListener('change', () => {
  photo = $('sPhoto').files[0] || null;
  const p = $('sPrev');
  if (photo) { p.src = URL.createObjectURL(photo); p.classList.remove('hide'); } else p.classList.add('hide');
  $('sRead').disabled = !photo;
});
const staples = () => { const s = new Set(); shops.forEach(r => (r.items || []).forEach(i => { if (i.staple) s.add(String(i.name).toLowerCase()); })); return s; };
const STEPS = { 'loading tesseract core': 'Loading the text reader', 'initializing tesseract': 'Starting up', 'loading language traineddata': 'Loading German and English', 'initializing api': 'Starting up', 'recognizing text': 'Reading the receipt' };
$('sRead').addEventListener('click', async () => {
  if (!photo) return;
  $('sRead').disabled = true; $('sProg').classList.remove('hide'); $('sProg').value = 0;
  say('sReadMsg', 'Starting the text reader. The first time takes up to a minute.');
  try {
    const text = await Receipt.read(photo, (st, p) => { $('sProg').value = p; $('sReadMsg').textContent = (STEPS[st] || st) + '…'; });
    $('sRaw').textContent = text; $('sRawBox').classList.remove('hide');
    const r = Receipt.parse(text), st = staples();
    $('sItems').innerHTML = '';
    r.items.forEach(i => itemRow({ ...i, staple: st.has(i.name.toLowerCase()) }));
    if (r.store) $('sStore').value = r.store;
    if (r.date) $('sDate').value = r.date;
    if (r.total != null) $('sTotal').value = r.total;
    const sum = Math.round(r.items.reduce((a, i) => a + (i.price || 0), 0) * 100) / 100;
    const gap = r.total != null && Math.abs(sum - r.total) > 0.05 ? ` The items add up to ${money(sum)} but the total says ${money(r.total)}, so something may be missing or misread.` : '';
    say('sReadMsg', r.items.length ? `Found ${r.items.length} items.${gap} Check them against the photo, fix any mistakes, then save.` : 'Could not find items. Add them by hand below.', !r.items.length);
  } catch (e) { say('sReadMsg', 'Could not read it: ' + (e.message || e) + '. Add items by hand.', 1); }
  $('sProg').classList.add('hide'); $('sRead').disabled = false;
});
function resetShop() {
  $('sItems').innerHTML = ''; $('sStore').value = ''; $('sTotal').value = ''; $('sPhoto').value = ''; photo = null;
  $('sPrev').classList.add('hide'); $('sRead').disabled = true; $('sRawBox').classList.add('hide'); $('sDate').value = localDate(new Date());
}
$('sSave').addEventListener('click', async () => {
  const items = [...$('sItems').children].map(tr => ({ name: tr.querySelector('.i-n').value.trim(), category: tr.querySelector('.i-c').value, price: tr.querySelector('.i-p').value === '' ? null : +tr.querySelector('.i-p').value, staple: tr.querySelector('.i-s').checked })).filter(i => i.name);
  const total = $('sTotal').value !== '' ? +$('sTotal').value : Math.round(items.reduce((a, i) => a + (i.price || 0), 0) * 100) / 100;
  if (!items.length && !total) return say('sMsg', 'Add at least the total or one item.', 1);
  const rec = { id: Store.uid(), kind: picked($('sKind'))[0] || 'Grocery run', store: $('sStore').value.trim(), day: $('sDate').value || localDate(new Date()), total, items, currency: S.currency, by: S.me || '', created: Date.now(), synced: false };
  try { await Store.put('receipts', rec); say('sMsg', 'Receipt saved.'); resetShop(); await load(); Sync.run(); }
  catch (e) { say('sMsg', 'Could not save: ' + e.message, 1); }
});

// ---------- check-in ----------
let qSet = [], qAns = {}, mod = null, modKey = '';
const cwho = () => picked($('cWho'))[0] || S.me || '';
// The next check-in opens 3 calendar days after the last one this person saved.
function nextDue(who) {
  const last = checks.filter(c => (c.who || '') === who).reduce((a, c) => (c.day || '') > a ? c.day : a, '');
  if (!last) return null;
  const d = new Date(last + 'T12:00'); d.setDate(d.getDate() + 3); return localDate(d);
}
const isDue = who => { const n = nextDue(who); return !n || localDate(new Date()) >= n; };
function pickQs() {
  const done = checks.filter(c => (c.who || '') === cwho()).length;
  const locked = !isDue(cwho());
  $('cQs').classList.toggle('hide', locked); $('cSave').classList.toggle('hide', locked);
  if (locked) {
    const n = new Date(nextDue(cwho()) + 'T12:00');
    $('cHead').innerHTML = `<div class="card"><h3>All done for now</h3><p>Your next check-in opens on <b>${esc(n.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }))}</b>.</p></div>`;
    qSet = []; return;
  }
  modKey = ORDER[done % ORDER.length]; mod = MODS[modKey];
  qSet = [...PULSE, ...mod.items]; qAns = {};
  $('cHead').innerHTML = `<p class="note">Check-in ${done + 1}: 5 pulse questions, then <b>${esc(mod.title)}</b>. ${esc(mod.src)} ${esc(mod.why)} Skip any you like.</p>`;
  $('cQs').innerHTML = qSet.map((q, qi) => (qi === 0 ? '<h3>Quick pulse</h3><p class="note">The same 5 questions every time, so patterns show up.</p>' : qi === PULSE.length ? `<h3>${esc(mod.title)}</h3>${mod.lead ? `<p><b>${esc(mod.lead)}</b></p>` : ''}` : '') + `<div class="q"><label class="f" for="q_${q.id}">${esc(q.t)}</label>${
    q.k === 'text' ? `<textarea id="q_${q.id}" data-q="${q.id}"></textarea>` :
    q.k === 'scale' ? `<div class="scale" data-q="${q.id}">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-v="${v}" aria-pressed="false">${v}</button>`).join('')}</div><div class="row note"><span>${esc(q.lo)}</span><span class="r">${esc(q.hi)}</span></div>` :
    `<div class="chips" data-q="${q.id}" id="q_${q.id}">${q.o.map(o => `<button type="button" data-v="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`}</div>`).join('');
}
$('cWho').addEventListener('change', pickQs);
$('cQs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const g = b.parentElement;
  for (const x of g.children) x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); qAns[g.dataset.q] = b.dataset.v;
});
$('cSave').addEventListener('click', async () => {
  $('cQs').querySelectorAll('textarea').forEach(t => { if (t.value.trim()) qAns[t.dataset.q] = t.value.trim(); });
  const answers = qSet.filter(q => qAns[q.id] != null).map(q => ({ id: q.id, q: (mod.lead && !q.id.startsWith('p_') ? mod.lead + ' ' : '') + q.t, a: qAns[q.id] }));
  if (!answers.length) return say('cMsg', 'Answer at least one question.', 1);
  const rec = { id: Store.uid(), who: cwho(), module: modKey, answers, at: Date.now(), day: localDate(new Date()), synced: false };
  try { await Store.put('checkins', rec); await load(); pickQs(); scrollTo(0, 0); say('cMsg', 'Thanks! Saved.'); Sync.run(); }
  catch (e) { say('cMsg', 'Could not save: ' + e.message, 1); }
});

// ---------- setup ----------
$('hNames').addEventListener('input', () => { const n = $('hNames').value.split(',').map(s => s.trim()).filter(Boolean); chips($('hMe'), n, S.me); });
$('hSave').addEventListener('click', async () => {
  S.names = $('hNames').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 12);
  S.me = picked($('hMe'))[0] || S.me || S.names[0] || '';
  S.currency = $('hCur').value; S.budget = $('hBudget').value ? +$('hBudget').value : null;
  S.start = S.start || localDate(new Date());
  await Store.set('settings', S); renderPeople(); pickQs(); render(); say('hMsg', 'Saved.');
});

// ---------- calendar reminders (.ics) ----------
function ics() {
  const at = (id, dflt) => { const [h, m] = ($(id).value || dflt).split(':').map(Number); const x = new Date(); x.setHours(h, m, 0, 0); if (x < new Date()) x.setDate(x.getDate() + 1); return x; };
  const d = at('rTime', '20:40'), c = at('rCheck', '21:15');
  const f = x => x.getFullYear() + pad(x.getMonth() + 1) + pad(x.getDate()) + 'T' + pad(x.getHours()) + pad(x.getMinutes()) + '00';
  const url = location.href.split('#')[0];
  const sun = new Date(d); sun.setDate(sun.getDate() + ((7 - sun.getDay()) % 7)); { const [bh, bm] = ($('rBak').value || '11:00').split(':').map(Number); sun.setHours(bh, bm, 0, 0); if (sun < new Date()) sun.setDate(sun.getDate() + 7); }
  const ev = (uid, start, rule, title, hash) => ['BEGIN:VEVENT', 'UID:' + uid + '@kitchen-log', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(start), 'DURATION:PT10M', 'RRULE:' + rule, 'SUMMARY:' + title, 'URL:' + url + hash, 'DESCRIPTION:Open Kitchen log: ' + url + hash, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + title, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kitchen log//EN', 'CALSCALE:GREGORIAN',
    ...ev('daily', d, 'FREQ=DAILY', 'Kitchen log: log today\'s meals', '#meal'),
    ...ev('checkin', c, 'FREQ=DAILY;INTERVAL=3', 'Kitchen log: check-in due', '#check'),
    ...ev('backup', sun, 'FREQ=WEEKLY', 'Kitchen log: sync or back up', '#home'),
    'END:VCALENDAR'].join('\r\n');
}
async function saveFile(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'downloaded';
}
$('rAdd').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics()], { type: 'text/calendar' }));
  a.download = 'kitchen-log-reminders.ics'; document.body.appendChild(a); a.click(); a.remove();
  say('rMsg', 'Open the downloaded file and tap "Add all" to put the reminders in your calendar.');
});

// ---------- export / import ----------
async function exportJson() {
  const data = { app: 'kitchen-log', version: 1, exportedAt: new Date().toISOString(), ...(await Store.dump()) };
  const r = await saveFile(`kitchen-log-${(S.me || 'me').toLowerCase().replace(/\W+/g, '-')}-${localDate(new Date())}.json`, JSON.stringify(data, null, 1), 'application/json');
  if (r !== 'cancelled') { await Store.set('lastBackup', Date.now()); render(); say('eMsg', 'Backup saved.'); }
}
$('eJson').addEventListener('click', exportJson);
const csvCell = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
$('eCsv').addEventListener('click', async () => {
  const rows = [['Type', 'Date', 'Who', 'Meal or store', 'Detail', 'Category or source', 'Amount', 'Rating or staple']];
  meals.forEach(m => rows.push(['Meal', m.day, (m.who || []).join(' & '), m.type, m.what, m.source, m.cost ?? '', m.again ?? '']));
  shops.forEach(r => (r.items || []).forEach(i => rows.push(['Item', r.day, r.by, r.store, i.name, i.category, i.price ?? '', i.staple ? 'staple' : ''])));
  shops.forEach(r => rows.push(['Receipt total', r.day, r.by, r.store, r.kind, '', r.total ?? '', '']));
  checks.forEach(c => c.answers.forEach(a => rows.push(['Check-in', c.day, c.who, c.module, a.q, '', '', a.a])));
  await saveFile(`kitchen-log-${localDate(new Date())}.csv`, '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n'), 'text/csv');
});
$('eImport').addEventListener('change', async () => {
  const f = $('eImport').files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.app !== 'kitchen-log') throw new Error('This is not a Kitchen log backup.');
    let n = 0;
    for (const s of ['meals', 'receipts', 'checkins']) for (const r of (d[s] || [])) if (r && typeof r.id === 'string') { await Store.put(s, r); n++; }
    if (d.settings && !S.names.length) { S = { ...S, ...d.settings }; await Store.set('settings', S); renderPeople(); }
    await load(); say('eMsg', `Restored ${n} entries.`);
  } catch (e) { say('eMsg', 'Could not restore: ' + e.message, 1); }
  $('eImport').value = '';
});
let armX = false;
$('xAll').addEventListener('click', async () => {
  if (!armX) { armX = true; $('xAll').textContent = 'Tap again to delete everything'; setTimeout(() => { armX = false; $('xAll').textContent = 'Delete all data'; }, 5000); return; }
  for (const s of ['meals', 'receipts', 'checkins', 'kv']) await Store.clear(s);
  S = { names: [], me: '', currency: 'EUR', budget: null, start: null };
  armX = false; $('xAll').textContent = 'Delete all data'; renderPeople(); await load(); say('xMsg', 'All data on this phone was deleted.');
});

// ---------- history ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-del]'); if (!b) return;
  if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Delete?'; return; }
  const [s, id] = b.dataset.del.split('/'); await Store.del(s, id); await load();
});

// ---------- render ----------
async function render() {
  const start = S.start || (meals.length ? localDate(new Date(Math.min(...meals.map(m => m.at)))) : null);
  const days = start ? Math.max(1, Math.floor((new Date(localDate(new Date())) - new Date(start)) / 864e5) + 1) : 0;
  $('progbar').style.width = Math.min(100, days / 30 * 100) + '%';
  $('sub').textContent = !start ? 'Collecting data. Suggestions come after the month.' : days >= 30 ? `Day ${days}. A month of data is in. Time to export.` : `Day ${days} of 30: collecting data.`;
  $('sMeals').textContent = meals.length; $('sShop').textContent = shops.length;
  const mon = localDate(new Date()).slice(0, 7), ms = shops.filter(s => (s.day || '').startsWith(mon));
  const spend = ms.reduce((a, s) => a + (+s.total || 0), 0);
  $('sSpend').textContent = money(spend);
  $('setupBox').classList.toggle('hide', !!S.names.length);
  const last = checks.some(c => (c.who || '') === (S.me || ''));
  $('dueBox').classList.toggle('hide', !S.names.length || !isDue(S.me || ''));
  $('dueText').textContent = last ? 'Your 3-day check-in is due.' : 'Start with your first food habits check-in.';
  const lb = Math.max(await Store.get('lastBackup', 0), await Store.get('lastSync', 0));
  $('bakBox').classList.toggle('hide', !(meals.length + shops.length) || Date.now() - (lb || S.start && new Date(S.start).getTime() || Date.now()) < 7 * 864e5);
  const by = {}; ms.forEach(s => (s.items || []).forEach(i => { by[i.category || 'Other'] = (by[i.category || 'Other'] || 0) + (+i.price || 0); }));
  const arr = Object.entries(by).sort((a, b) => b[1] - a[1]), max = arr[0]?.[1] || 1;
  $('hBars').innerHTML = arr.length ? arr.map(([c, v]) => `<div><span><b>${esc(c)}</b><span>${esc(money(v))}</span></span><i style="width:${Math.max(2, v / max * 100)}%"></i></div>`).join('') + (S.budget ? `<p class="note">Budget ${esc(money(S.budget))}, spent ${esc(money(spend))} so far.</p>` : '') : '<p class="note">No receipts this month yet.</p>';
  $('hMeals').innerHTML = meals.slice(0, 60).map(m => `<li><div class="t"><b>${esc(m.what)}</b><div class="m">${esc(new Date(m.at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${esc(m.type)} · ${esc(m.source)}${m.who?.length ? ' · ' + esc(m.who.join(', ')) : ''}${m.cost != null ? ' · ' + esc(money(m.cost)) : ''}${m.again ? ' · again ' + esc(m.again) + '/5' : ''}</div></div><button data-del="meals/${esc(m.id)}" aria-label="Delete">×</button></li>`).join('') || '<li class="note">Nothing logged yet.</li>';
  $('hShops').innerHTML = shops.slice(0, 40).map(s => `<li><div class="t"><b>${esc(s.store || s.kind)}</b> ${esc(money(s.total))}<div class="m">${esc(s.day)} · ${esc(s.kind)} · ${(s.items || []).length} items</div></div><button data-del="receipts/${esc(s.id)}" aria-label="Delete">×</button></li>`).join('') || '<li class="note">No receipts yet.</li>';
  const p = await Sync.pending();
  $('gPending').textContent = p ? `${p} entries waiting to sync.` : 'Everything is synced.';
  $('syncBox').classList.toggle('hide', !(p && Sync.ready && !Sync.signedIn() && (await Store.get('google', {})).signedIn));
}
async function load() {
  meals = (await Store.all('meals')).sort((a, b) => b.at - a.at);
  shops = (await Store.all('receipts')).sort((a, b) => (b.day || '').localeCompare(a.day || '') || b.created - a.created);
  checks = await Store.all('checkins');
  await render();
}

// ---------- Google ----------
function gUI() {
  const on = Sync.signedIn();
  $('gIn').classList.toggle('hide', on); $('gOut').classList.toggle('hide', !on); $('gNow').classList.toggle('hide', !on);
}
$('gIn').addEventListener('click', () => Sync.signIn());
$('syncGo').addEventListener('click', () => Sync.signIn());
$('gNow').addEventListener('click', () => Sync.run());
$('gOut').addEventListener('click', () => Sync.signOut());
Sync.on(async s => {
  if (s.syncing) $('gMsg').textContent = 'Syncing…';
  if (s.error) { say('gMsg', s.error, 1); if (/404/.test(s.error)) { await Store.set('sheetId', null); await Store.set('jsonId', null); } }
  if (s.synced) {
    $('gMsg').textContent = ''; await load();
    const a = $('gSheet'); a.href = s.sheetUrl; a.classList.remove('hide');
  }
  gUI(); render();
});
function initGoogle(tries = 0) {
  if (Sync.init()) { $('gBox').classList.remove('hide'); gUI(); Sync.sheetUrl().then(u => { if (u) { $('gSheet').href = u; $('gSheet').classList.remove('hide'); } }); return; }
  if (window.CONFIG && CONFIG.googleClientId && tries < 40) setTimeout(() => initGoogle(tries + 1), 250);
}

// ---------- start ----------
(async () => {
  S = { ...S, ...(await Store.get('settings', {})) };
  renderPeople(); resetMeal(); chips($('sKind'), KINDS, 'Grocery run'); $('sDate').value = localDate(new Date());
  await load(); pickQs(); show(location.hash.slice(1) || 'meal');
  if (await Store.persist()) $('eInfo').textContent = 'Everything is stored on this phone, protected from automatic clean-up.';
  initGoogle();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
