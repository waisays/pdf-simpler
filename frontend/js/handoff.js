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
      try { await put(files); location.href = App.link(`/tool.html?t=${toolId}&from=home`); }
      catch (e) { location.href = App.link(`/tool.html?t=${toolId}`); }
    },
    take,
  };
})();
