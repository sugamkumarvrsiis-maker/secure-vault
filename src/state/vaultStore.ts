import { create } from "zustand";
import { cryptoClient } from "../crypto/cryptoClient";
import type { CredentialEntry, VaultHeader } from "../crypto/types";
import { emptyTmsSite, type TmsSite } from "../crypto/types";
import * as db from "../db/vaultDb";
import type { VaultSnapshot } from "../db/vaultDb";
import { SearchIndex } from "../search/searchEngine";

/**
 * Vault data + unlock state (Zustand). All crypto + DB work is async and
 * performed in store actions / worker — never inside React render (Sec. 3/5).
 */
export type VaultStatus = "loading" | "no-vault" | "locked" | "unlocked" | "busy";

interface VaultState {
  status: VaultStatus;
  error: string | null;
  header: VaultHeader | null;
  entries: CredentialEntry[];
  /** bumped whenever entries change; lets components subscribe cheaply */
  version: number;

  init: () => Promise<void>;
  createVault: (password: string) => Promise<void>;
  unlock: (password: string) => Promise<void>;
  lock: () => Promise<void>;
  /** benchmark/demo: seed N synthetic encrypted records into a fresh vault */
  seedBenchmarkVault: (count: number) => Promise<void>;
  /** clear everything, then seed exactly 5 synthetic TMS sites (demo). Refuses if data exists unless forced. */
  seedTmsDemo: (opts?: { force?: boolean }) => Promise<void>;
  /** wipe all encrypted records + vault; a local encrypted backup snapshot is saved first */
  clearAll: () => Promise<void>;
  exportBackup: () => Promise<VaultSnapshot>;
  restoreBackup: (snapshot: VaultSnapshot) => Promise<void>;
  restoreLastBackup: () => Promise<boolean>;
  upsertEntry: (entry: CredentialEntry) => Promise<void>;
  removeEntry: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
}

const index = new SearchIndex();
export function searchIndex(): SearchIndex {
  return index;
}

function rebuildIndex(entries: CredentialEntry[]): void {
  index.setEntries(entries);
}

let persisted = false; // bench seeds are in-memory only

export const useVaultStore = create<VaultState>((set, get) => ({
  status: "loading",
  error: null,
  header: null,
  entries: [],
  version: 0,

  init: async () => {
    try {
      const header = await db.loadHeader();
      set({ header, status: header ? "locked" : "no-vault" });
    } catch (err) {
      set({ status: "no-vault", error: errMessage(err) });
    }
  },

  createVault: async (password) => {
    set({ status: "busy", error: null });
    try {
      const res = await cryptoClient().request({ kind: "create-vault", password });
      if (!res.ok || res.kind !== "vault-created") throw new Error("Failed to create vault");
      await db.saveHeader(res.header);
      persisted = true;
      rebuildIndex([]);
      set({ status: "unlocked", header: res.header, entries: [], version: get().version + 1 });
    } catch (err) {
      set({ status: "no-vault", error: errMessage(err) });
      throw err;
    }
  },

  unlock: async (password) => {
    const header = get().header;
    if (!header) throw new Error("No vault to unlock");
    set({ status: "busy", error: null });
    try {
      const res = await cryptoClient().request({ kind: "unlock", password, header });
      if (!res.ok) throw new Error(res.message);
      const records = await db.loadAllRecords();
      const dec = await cryptoClient().request({ kind: "decrypt-entries", records });
      if (!dec.ok || dec.kind !== "decrypted-entries") throw new Error("Failed to read vault");
      rebuildIndex(dec.entries);
      persisted = true;
      set({ status: "unlocked", entries: dec.entries, error: null, version: get().version + 1 });
    } catch (err) {
      set({ status: "locked", error: errMessage(err) });
      throw err;
    }
  },

  lock: async () => {
    try {
      await cryptoClient().request({ kind: "lock" });
    } finally {
      rebuildIndex([]);
      set({ status: get().header ? "locked" : "no-vault", entries: [], version: get().version + 1 });
    }
  },

  seedBenchmarkVault: async (count) => {
    set({ status: "busy", error: null });
    const res = await cryptoClient().request({ kind: "seed", count });
    if (!res.ok || res.kind !== "seeded") throw new Error("seed failed");
    rebuildIndex(res.entries);
    persisted = false;
    set({
      status: "unlocked",
      header: res.header,
      entries: res.entries,
      version: get().version + 1,
    });
  },


  seedTmsDemo: async (opts) => {
    set({ status: "busy", error: null });
    try {
      // Safety: never wipe an existing vault unless explicitly forced (prevents accidental data loss via URL params).
      const existingHeader = await db.loadHeader();
      if (existingHeader && !opts?.force) {
        set({ status: "locked", header: existingHeader, error: "Demo seed blocked: existing vault found. Use Settings > Clear & seed 5 TMS to replace explicitly." });
        return;
      }
      await db.clearAll();
      const created = await cryptoClient().request({ kind: "create-vault", password: "tms-demo-not-a-real-vault" });
      if (!created.ok || created.kind !== "vault-created") throw new Error("create vault failed");
      const entries = tmsDemoEntries();
      // encrypt each in worker (off UI thread); demo in-memory only
      for (const e of entries) await cryptoClient().request({ kind: "encrypt-entry", entry: e });
      rebuildIndex(entries);
      persisted = false;
      set({ status: "unlocked", header: created.header, entries, version: get().version + 1, error: null });
    } catch (err) {
      set({ status: "no-vault", error: err instanceof Error ? err.message : String(err) });
      throw err;
    }
  },

  clearAll: async () => {
    try { await cryptoClient().request({ kind: "lock" }); } catch { /* ignore */ }
    await db.clearAll();
    rebuildIndex([]);
    persisted = false;
    set({ status: "no-vault", header: null, entries: [], version: get().version + 1 });
  },

  exportBackup: async () => {
    return await db.exportSnapshot();
  },

  restoreBackup: async (snapshot) => {
    await db.importSnapshot(snapshot);
    try { await cryptoClient().request({ kind: "lock" }); } catch { /* ignore */ }
    rebuildIndex([]);
    persisted = false;
    set({ status: snapshot.header ? "locked" : "no-vault", header: snapshot.header ?? null, entries: [], version: get().version + 1, error: null });
  },

  restoreLastBackup: async () => {
    const snap = await db.loadBackupSnapshot();
    if (!snap || (!snap.header && snap.records.length === 0)) return false;
    await get().restoreBackup(snap);
    return true;
  },

  upsertEntry: async (entry) => {
    const res = await cryptoClient().request({ kind: "encrypt-entry", entry });
    if (!res.ok || res.kind !== "encrypted") throw new Error("encrypt failed");
    if (persisted) await db.putRecord(res.record);
    const entries = get().entries;
    const idx = entries.findIndex((e) => e.id === entry.id);
    const next = idx === -1 ? [...entries, entry] : entries.map((e) => (e.id === entry.id ? entry : e));
    rebuildIndex(next);
    set({ entries: next, version: get().version + 1 });
  },

  removeEntry: async (id) => {
    if (persisted) await db.deleteRecord(id);
    const next = get().entries.filter((e) => e.id !== id);
    rebuildIndex(next);
    set({ entries: next, version: get().version + 1 });
  },

  toggleFavorite: async (id) => {
    const entries = get().entries;
    const target = entries.find((e) => e.id === id);
    if (!target) return;
    await get().upsertEntry({ ...target, favorite: !target.favorite, updatedAt: Date.now() });
  },
}));

function errMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Exactly 5 synthetic TMS sites matching the TMS schema. NOT real secrets. */
function tmsDemoEntries(): CredentialEntry[] {
  const base = emptyTmsSite();
  const now = Date.now();
  const rows: Partial<TmsSite>[] = [
    { plazaName: "Central Plaza", projectCode: "CP-001", status: "Operational", serverPassword: "demo-server-1", laneReportingPcPassword: "demo-pc-1", ultraViewerId: "UV-1001", ultraViewerPassword: "demo-uv-1", anyDeskId: "AD 100 100 100", anyDeskPassword: "demo-ad-1", rustDeskId: "100000001", rustDeskPassword: "demo-rustdesk-1", routerFirewallIp: "192.168.1.1", routerUsername: "admin", routerPassword: "demo-rtr-1", nvrIp: "192.168.1.50", nvrUsername: "admin", nvrPassword: "demo-nvr-1", antivirus: "Windows Defender", remarks: "Sample site 1 (synthetic)" },
    { plazaName: "North Terminal", projectCode: "NT-002", status: "Operational", serverPassword: "demo-server-2", laneReportingPcPassword: "demo-pc-2", ultraViewerId: "UV-1002", ultraViewerPassword: "demo-uv-2", anyDeskId: "AD 200 200 200", anyDeskPassword: "demo-ad-2", rustDeskId: "100000002", rustDeskPassword: "demo-rustdesk-2", routerFirewallIp: "192.168.2.1", routerUsername: "admin", routerPassword: "demo-rtr-2", nvrIp: "192.168.2.50", nvrUsername: "admin", nvrPassword: "demo-nvr-2", antivirus: "Sophos", remarks: "Sample site 2 (synthetic)" },
    { plazaName: "South Gate", projectCode: "SG-003", status: "Maintenance", serverPassword: "demo-server-3", laneReportingPcPassword: "demo-pc-3", ultraViewerId: "UV-1003", ultraViewerPassword: "demo-uv-3", anyDeskId: "AD 300 300 300", anyDeskPassword: "demo-ad-3", rustDeskId: "100000003", rustDeskPassword: "demo-rustdesk-3", routerFirewallIp: "192.168.3.1", routerUsername: "admin", routerPassword: "demo-rtr-3", nvrIp: "192.168.3.50", nvrUsername: "admin", nvrPassword: "demo-nvr-3", antivirus: "ESET", remarks: "Sample site 3 (synthetic)" },
    { plazaName: "East Plaza", projectCode: "EP-004", status: "Standby", serverPassword: "demo-server-4", laneReportingPcPassword: "demo-pc-4", ultraViewerId: "UV-1004", ultraViewerPassword: "demo-uv-4", anyDeskId: "AD 400 400 400", anyDeskPassword: "demo-ad-4", rustDeskId: "100000004", rustDeskPassword: "demo-rustdesk-4", routerFirewallIp: "192.168.4.1", routerUsername: "admin", routerPassword: "demo-rtr-4", nvrIp: "192.168.4.50", nvrUsername: "admin", nvrPassword: "demo-nvr-4", antivirus: "Kaspersky", remarks: "Sample site 4 (synthetic)" },
    { plazaName: "West Bank", projectCode: "WB-005", status: "Operational", serverPassword: "demo-server-5", laneReportingPcPassword: "demo-pc-5", ultraViewerId: "UV-1005", ultraViewerPassword: "demo-uv-5", anyDeskId: "AD 500 500 500", anyDeskPassword: "demo-ad-5", rustDeskId: "100000005", rustDeskPassword: "demo-rustdesk-5", routerFirewallIp: "192.168.5.1", routerUsername: "admin", routerPassword: "demo-rtr-5", nvrIp: "192.168.5.50", nvrUsername: "admin", nvrPassword: "demo-nvr-5", antivirus: "Windows Defender", remarks: "Sample site 5 (synthetic)" },
  ];
  return rows.map((r, i) => ({
    id: "tms-demo-" + (i + 1),
    title: r.plazaName ?? ("TMS Site " + (i + 1)),
    username: r.routerUsername ?? "",
    password: r.serverPassword ?? "",
    url: "",
    notes: r.remarks ?? "",
    tags: ["tms", (r.status ?? "").toLowerCase()].filter(Boolean),
    category: "tms-site",
    favorite: false,
    createdAt: now - i * 1000,
    updatedAt: now - i * 1000,
    tms: { ...base, ...r },
  }));
}
