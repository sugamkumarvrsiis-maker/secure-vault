import type { EncryptedRecord, VaultHeader } from "../crypto/types";

/**
 * Encrypted-at-rest persistence (IndexedDB). Only EncryptedRecord + VaultHeader
 * are stored; no plaintext ever touches disk. All async, outside render (Sec. 3/5).
 */
const DB_NAME = "securevault";
const DB_VERSION = 2;
const STORE_META = "meta";
const STORE_RECORDS = "records";
const STORE_BACKUP = "backup";
const HEADER_KEY = "vault-header";
const BACKUP_KEY = "last";

export interface VaultSnapshot {
  app: "securevault";
  format: 1;
  exportedAt: number;
  header: VaultHeader | null;
  records: EncryptedRecord[];
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
      if (!db.objectStoreNames.contains(STORE_RECORDS)) db.createObjectStore(STORE_RECORDS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(STORE_BACKUP)) db.createObjectStore(STORE_BACKUP);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(db: IDBDatabase, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadHeader(): Promise<VaultHeader | null> {
  const db = await openDb();
  try {
    const h = await tx<VaultHeader | undefined>(db, STORE_META, "readonly", (s) => s.get(HEADER_KEY));
    return h ?? null;
  } finally {
    db.close();
  }
}

export async function saveHeader(header: VaultHeader): Promise<void> {
  const db = await openDb();
  try {
    await tx(db, STORE_META, "readwrite", (s) => s.put(header, HEADER_KEY));
  } finally {
    db.close();
  }
}

export async function loadAllRecords(): Promise<EncryptedRecord[]> {
  const db = await openDb();
  try {
    return await tx<EncryptedRecord[]>(db, STORE_RECORDS, "readonly", (s) => s.getAll());
  } finally {
    db.close();
  }
}

export async function putRecord(record: EncryptedRecord): Promise<void> {
  const db = await openDb();
  try {
    await tx(db, STORE_RECORDS, "readwrite", (s) => s.put(record));
  } finally {
    db.close();
  }
}

export async function deleteRecord(id: string): Promise<void> {
  const db = await openDb();
  try {
    await tx(db, STORE_RECORDS, "readwrite", (s) => s.delete(id));
  } finally {
    db.close();
  }
}

export async function exportSnapshot(): Promise<VaultSnapshot> {
  const header = await loadHeader();
  const records = await loadAllRecords();
  return { app: "securevault", format: 1, exportedAt: Date.now(), header, records };
}

export async function importSnapshot(snapshot: VaultSnapshot): Promise<void> {
  if (!snapshot || snapshot.app !== "securevault" || !Array.isArray(snapshot.records)) {
    throw new Error("Invalid vault backup file");
  }
  const db = await openDb();
  try {
    await tx(db, STORE_META, "readwrite", (s) => s.clear());
    await tx(db, STORE_RECORDS, "readwrite", (s) => s.clear());
    if (snapshot.header) await tx(db, STORE_META, "readwrite", (s) => s.put(snapshot.header, HEADER_KEY));
    for (const rec of snapshot.records) {
      await tx(db, STORE_RECORDS, "readwrite", (s) => s.put(rec));
    }
  } finally {
    db.close();
  }
}

/** Keep an automatic local backup snapshot (encrypted-only) so accidental wipes can be rolled back. */
export async function saveBackupSnapshot(snapshot: VaultSnapshot): Promise<void> {
  const db = await openDb();
  try {
    await tx(db, STORE_BACKUP, "readwrite", (s) => s.put(snapshot, BACKUP_KEY));
  } finally {
    db.close();
  }
}

export async function loadBackupSnapshot(): Promise<VaultSnapshot | null> {
  const db = await openDb();
  try {
    const s = await tx<VaultSnapshot | undefined>(db, STORE_BACKUP, "readonly", (st) => st.get(BACKUP_KEY));
    return s ?? null;
  } finally {
    db.close();
  }
}

export async function clearAll(): Promise<void> {
  // Safety net: snapshot current encrypted vault before destructive clear.
  try {
    const snap = await exportSnapshot();
    if (snap.header || snap.records.length > 0) await saveBackupSnapshot(snap);
  } catch {
    // best-effort backup; continue with clear
  }
  const db = await openDb();
  try {
    await tx(db, STORE_META, "readwrite", (s) => s.clear());
    await tx(db, STORE_RECORDS, "readwrite", (s) => s.clear());
  } finally {
    db.close();
  }
}
