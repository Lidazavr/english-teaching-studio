'use strict';
// Store only a browser-native directory handle, never file contents or full OS paths.
(() => {
  const DB = 'ets-catalog-folder-memory-v1', STORE = 'preferences', KEY = 'last-directory';
  let queue = Promise.resolve();
  function open() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('Folder memory unavailable')); return; }
      const req = window.indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onerror = () => reject(req.error || new Error('Could not open folder memory'));
      req.onblocked = () => reject(new Error('Folder memory is blocked'));
      req.onsuccess = () => resolve(req.result);
    });
  }
  async function access(mode, operation) {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        let req;
        tx.oncomplete = () => resolve(req?.result);
        tx.onerror = tx.onabort = () => reject(tx.error || req?.error || new Error('Folder memory transaction failed'));
        try { req = operation(tx.objectStore(STORE)); }
        catch (error) { reject(error); try { tx.abort(); } catch {} }
      });
    } finally { db.close(); }
  }
  // Serialize writes so a later Change/Forget action always wins.
  function run(mode, operation) {
    const result = queue.then(() => access(mode, operation));
    queue = result.catch(() => {});
    return result;
  }
  window.ETS_FOLDER_MEMORY = {
    get: () => run('readonly', store => store.get(KEY)),
    save: handle => run('readwrite', store => store.put(handle, KEY)),
    forget: () => run('readwrite', store => store.delete(KEY))
  };
})();
