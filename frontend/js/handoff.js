/* Passes files picked on the home page to a tool page (IndexedDB, stays on the device). */
(function () {
  const DB = 'pdfsimpler-handoff', STORE = 'files';
  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function put(files) {
    const db = await open();
    await new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(files.map((f) => ({ name: f.name, type: f.type, blob: f })), 'pending');
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  }
  async function take() {
    try {
      const db = await open();
      return await new Promise((res) => {
        const tx = db.transaction(STORE, 'readwrite');
        const st = tx.objectStore(STORE);
        const g = st.get('pending');
        g.onsuccess = () => {
          st.delete('pending');
          res((g.result || []).map((x) => new File([x.blob], x.name, { type: x.type })));
        };
        g.onerror = () => res([]);
      });
    } catch (e) { return []; }
  }
  window.FileHandoff = {
    async go(toolId, files) {
      try { await put(files); location.href = App.link(`${Tools.url(toolId)}?from=home`); }
      catch (e) { location.href = App.link(Tools.url(toolId)); }
    },
    take,
  };

  /* Fill-form: keeps the entries while the tab is open (sessionStorage) and parks file + entries in IndexedDB
   * during the Stripe checkout redirect. Everything stays on this device; parked data expires after 2 hours. */
  const KEY = (fp) => `ps-ff:${fp}`;
  async function idb(mode, fn) {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, mode);
      const out = fn(tx.objectStore(STORE));
      tx.oncomplete = () => res(out && out.result); tx.onerror = () => rej(tx.error);
    });
  }
  window.FormResume = {
    keep(fp, values) { try { sessionStorage.setItem(KEY(fp), JSON.stringify(values)); } catch (e) { /* storage full / private mode */ } },
    values(fp) { try { return JSON.parse(sessionStorage.getItem(KEY(fp)) || 'null'); } catch (e) { return null; } },
    forget(fp) { try { sessionStorage.removeItem(KEY(fp)); } catch (e) { /* */ } },
    async park(files, fp, values, options) {
      try {
        await idb('readwrite', (st) => st.put({ files: files.map((f) => ({ name: f.name, type: f.type, blob: f })), fp, values, options, ts: Date.now() }, 'formpay'));
      } catch (e) { /* the user can re-open the file after paying */ }
    },
    async unpark() {
      try {
        const rec = await idb('readwrite', (st) => { const g = st.get('formpay'); st.delete('formpay'); return g; });
        if (!rec || Date.now() - rec.ts > 2 * 3600 * 1000) return null;
        return { files: rec.files.map((x) => new File([x.blob], x.name, { type: x.type })), values: rec.values, options: rec.options };
      } catch (e) { return null; }
    },
  };
})();
