// Google sign-in and syncing to the person's own Google Drive.
// Scope drive.file: the app can only see files it created itself (one Sheet and one JSON file).
const Sync = (() => {
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const SHEET_NAME = 'Kitchen log';
  const JSON_NAME = 'kitchen-log.json';
  const TABS = {
    Meals: ['Logged by', 'Date', 'Time', 'Meal', 'Who ate', 'Where from', 'What', 'Cost', 'Eat again (1-5)', 'Felt after', 'Id'],
    Receipts: ['Logged by', 'Date', 'Kind', 'Store or app', 'Total', 'Currency', 'Items', 'Id'],
    Items: ['Receipt date', 'Store or app', 'Item', 'Category', 'Price', 'Staple', 'Receipt id'],
    Checkins: ['Who', 'Date', 'Section', 'Question id', 'Question', 'Answer', 'Check-in id']
  };
  let token = null, expires = 0, client = null, ready = false, busy = false;
  const listeners = new Set();
  const emit = s => listeners.forEach(f => { try { f(s); } catch (e) {} });

  function init() {
    if (!window.CONFIG || !CONFIG.googleClientId) return false;
    if (!window.google || !google.accounts || !google.accounts.oauth2) return false;
    client = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.googleClientId,
      scope: SCOPE,
      callback: r => {
        if (r.error) { emit({ error: 'Sign-in was cancelled or failed.' }); return; }
        token = r.access_token; expires = Date.now() + (r.expires_in - 60) * 1000;
        Store.set('google', { signedIn: true });
        emit({ signedIn: true });
        run();
      }
    });
    ready = true;
    return true;
  }
  const signedIn = () => token && Date.now() < expires;
  // Must be called from a tap: Google shows its own sign-in window.
  function signIn() { if (client) client.requestAccessToken({ prompt: '' }); }
  function signOut() {
    if (token && window.google) google.accounts.oauth2.revoke(token, () => {});
    token = null; expires = 0; Store.set('google', { signedIn: false }); emit({ signedIn: false });
  }

  async function api(url, opt = {}) {
    const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + token, ...(opt.headers || {}) } });
    if (r.status === 401) { token = null; throw new Error('Google sign-in expired. Tap "Sync now".'); }
    if (!r.ok) throw new Error('Google said ' + r.status + ': ' + (await r.text()).slice(0, 200));
    return r.status === 204 ? null : r.json();
  }
  async function findFile(name, mime) {
    const q = encodeURIComponent(`name='${name}' and mimeType='${mime}' and trashed=false`);
    const r = await api(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`);
    return r.files && r.files[0] ? r.files[0].id : null;
  }
  async function ensureSheet() {
    let id = await Store.get('sheetId');
    if (id) return id;
    id = await findFile(SHEET_NAME, 'application/vnd.google-apps.spreadsheet');
    if (!id) {
      const body = {
        properties: { title: SHEET_NAME },
        sheets: Object.entries(TABS).map(([title, head]) => ({
          properties: { title, gridProperties: { frozenRowCount: 1 } },
          data: [{ rowData: [{ values: head.map(h => ({ userEnteredValue: { stringValue: h }, userEnteredFormat: { textFormat: { bold: true } } })) }] }]
        }))
      };
      id = (await api('https://sheets.googleapis.com/v4/spreadsheets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).spreadsheetId;
    }
    await Store.set('sheetId', id);
    return id;
  }
  async function append(sheetId, tab, rows) {
    if (!rows.length) return;
    const range = encodeURIComponent(tab + '!A1');
    await api(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values: rows })
    });
  }
  async function writeJson(data) {
    let id = await Store.get('jsonId');
    if (!id) id = await findFile(JSON_NAME, 'application/json');
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    if (id) {
      await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: blob });
    } else {
      const meta = new Blob([JSON.stringify({ name: JSON_NAME, mimeType: 'application/json' })], { type: 'application/json' });
      const fd = new FormData(); fd.append('metadata', meta); fd.append('file', blob);
      id = (await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', body: fd })).id;
    }
    await Store.set('jsonId', id);
  }

  const time = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  async function pending() {
    let n = 0;
    for (const s of ['meals', 'receipts', 'checkins']) n += (await Store.all(s)).filter(r => !r.synced).length;
    return n;
  }

  async function run() {
    if (busy || !signedIn() || !navigator.onLine) return;
    busy = true; emit({ syncing: true });
    try {
      const sheet = await ensureSheet();
      const meals = (await Store.all('meals')).filter(r => !r.synced);
      await append(sheet, 'Meals', meals.map(m => [m.by || '', m.day, time(m.at), m.type || '', (m.who || []).join(', '), m.source || '', m.what || '', m.cost ?? '', m.again ?? '', m.feel || '', m.id]));
      for (const m of meals) await Store.put('meals', { ...m, synced: true });
      const recs = (await Store.all('receipts')).filter(r => !r.synced);
      await append(sheet, 'Receipts', recs.map(r => [r.by || '', r.day, r.kind, r.store || '', r.total ?? '', r.currency || '', (r.items || []).length, r.id]));
      await append(sheet, 'Items', recs.flatMap(r => (r.items || []).map(i => [r.day, r.store || '', i.name, i.category, i.price ?? '', i.staple ? 'yes' : '', r.id])));
      for (const r of recs) await Store.put('receipts', { ...r, synced: true });
      const chks = (await Store.all('checkins')).filter(r => !r.synced);
      await append(sheet, 'Checkins', chks.flatMap(c => c.answers.map(a => [c.who || '', c.day, c.module || '', a.id, a.q, String(a.a), c.id])));
      for (const c of chks) await Store.put('checkins', { ...c, synced: true });
      const dump = await Store.dump();
      await writeJson({ app: 'kitchen-log', version: 1, exportedAt: new Date().toISOString(), ...dump });
      await Store.set('lastSync', Date.now());
      emit({ synced: true, sheetUrl: 'https://docs.google.com/spreadsheets/d/' + sheet });
    } catch (e) {
      emit({ error: e.message || String(e) });
    } finally { busy = false; emit({ syncing: false }); }
  }

  addEventListener('online', run);
  return { init, signIn, signOut, signedIn, run, pending, on: f => listeners.add(f), get ready() { return ready; }, sheetUrl: async () => { const id = await Store.get('sheetId'); return id ? 'https://docs.google.com/spreadsheets/d/' + id : null; } };
})();
