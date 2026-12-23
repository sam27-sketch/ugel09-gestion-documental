import type { ExpedienteDoc } from '../types';

const DB_NAME = 'ugel09_documental';
const DB_VERSION = 1;
const STORE = 'documentos';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('tipo', 'tipo', { unique: false });
        store.createIndex('fecha', 'fechaISO', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const req = fn(store);
    let result: T;
    req.onsuccess = () => {
      result = req.result;
    };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
  });
}

export const DocDB = {
  async guardar(doc: ExpedienteDoc): Promise<IDBValidKey> {
    return withStore('readwrite', (store) => store.put(doc));
  },

  async obtenerTodos(): Promise<ExpedienteDoc[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const store = tx.objectStore(STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const docs = (req.result || []) as ExpedienteDoc[];
        docs.sort((a, b) => b.fechaISO.localeCompare(a.fechaISO));
        resolve(docs);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async eliminar(id: string): Promise<undefined> {
    return withStore('readwrite', (store) => store.delete(id));
  },

  async limpiarTodo(): Promise<undefined> {
    return withStore('readwrite', (store) => store.clear());
  },
};
