// Local storage on this phone (IndexedDB). Every record has an id and a `synced` flag.
const Store = (() => {
  const NAME = 'kitchen-log', VER = 1, STORES = ['meals', 'receipts', 'checkins', 'kv'];
  let dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(NAME, VER);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: s === 'kv' ? 'k' : 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode), s = t.objectStore(store);
      const out = fn(s);
      t.oncomplete = () => res(out && 'result' in out ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  return {
    uid,
    all: s => tx(s, 'readonly', st => st.getAll()),
    put: (s, v) => tx(s, 'readwrite', st => st.put(v)),
    del: (s, id) => tx(s, 'readwrite', st => st.delete(id)),
    clear: s => tx(s, 'readwrite', st => st.clear()),
    async get(k, dflt) { const r = await tx('kv', 'readonly', st => st.get(k)); return r ? r.v : dflt; },
    set: (k, v) => tx('kv', 'readwrite', st => st.put({ k, v })),
    async dump() {
      const o = {};
      for (const s of ['meals', 'receipts', 'checkins']) o[s] = await this.all(s);
      o.settings = await this.get('settings', {});
      return o;
    },
    async persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }
  };
})();
