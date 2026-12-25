/**
 * Vault crypto worker (Section 5: no blocking encryption on the UI thread;
 * Section final: never compromise encryption for performance).
 *
 * All AES-GCM encrypt/decrypt + PBKDF2 key derivation runs here, off the
 * main thread. Key material (KEK + raw vault key) lives ONLY inside this
 * worker; nothing secret is ever posted back to the page. `lock` zeroizes
 * retained key material. Vault key is imported non-extractable.
 */
import type {
  CryptoRequest,
  CryptoResponse,
  CredentialEntry,
  CredentialCategory,
  EncryptedRecord,
  VaultHeader,
} from "./types";
import { PBKDF2_ITERATIONS, VAULT_FORMAT_VERSION } from "./types";

const enc = new TextEncoder();
const dec = new TextDecoder();

let vaultKey: CryptoKey | null = null;
let vaultKeyRaw: Uint8Array | null = null;

function b64encode(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function b64decode(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function randomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

async function deriveKEK(password: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(password.normalize("NFKC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function encryptBytes(key: CryptoKey, plaintext: Uint8Array): Promise<{ iv: string; ciphertext: string }> {
  const iv = randomBytes(12); // 96-bit nonce, unique per encryption
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plaintext as BufferSource);
  return { iv: b64encode(iv), ciphertext: b64encode(new Uint8Array(ct)) };
}

function importVaultKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw as BufferSource, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function setVaultKeyFromRaw(raw: Uint8Array): Promise<void> {
  vaultKey = await importVaultKey(raw);
  // Retain raw copy ONLY inside worker for rekey; zeroized on lock.
  vaultKeyRaw = raw.slice();
}

async function wrapVaultKey(rawVaultKey: Uint8Array, password: string): Promise<VaultHeader> {
  const kdfSalt = randomBytes(16);
  const kdfIterations = PBKDF2_ITERATIONS;
  const kek = await deriveKEK(password, kdfSalt, kdfIterations);
  const { iv, ciphertext } = await encryptBytes(kek, rawVaultKey);
  return {
    version: VAULT_FORMAT_VERSION,
    kdfSalt: b64encode(kdfSalt),
    kdfIterations,
    kdf: "PBKDF2-SHA256",
    cipher: "AES-256-GCM",
    wrappedVaultKey: { iv, ciphertext },
    createdAt: Date.now(),
  };
}

async function createVault(password: string): Promise<VaultHeader> {
  const rawVaultKey = randomBytes(32);
  const header = await wrapVaultKey(rawVaultKey, password);
  await setVaultKeyFromRaw(rawVaultKey);
  rawVaultKey.fill(0);
  return header;
}

async function unlockVault(password: string, header: VaultHeader): Promise<void> {
  const kek = await deriveKEK(password, b64decode(header.kdfSalt), header.kdfIterations);
  let rawVaultKey: Uint8Array;
  try {
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64decode(header.wrappedVaultKey.iv) as BufferSource },
      kek,
      b64decode(header.wrappedVaultKey.ciphertext) as BufferSource,
    );
    rawVaultKey = new Uint8Array(pt);
  } catch {
    // AES-GCM auth failure == wrong password (or tampered header).
    throw new Error("Unable to unlock vault. Check your master password.");
  }
  await setVaultKeyFromRaw(rawVaultKey);
  rawVaultKey.fill(0);
}

async function encryptEntry(entry: CredentialEntry): Promise<EncryptedRecord> {
  if (!vaultKey) throw new Error("Vault is locked.");
  const { iv, ciphertext } = await encryptBytes(vaultKey, enc.encode(JSON.stringify(entry)));
  return { id: entry.id, iv, ciphertext, v: VAULT_FORMAT_VERSION };
}

async function decryptEntry(record: EncryptedRecord): Promise<CredentialEntry> {
  if (!vaultKey) throw new Error("Vault is locked.");
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64decode(record.iv) as BufferSource },
    vaultKey,
    b64decode(record.ciphertext) as BufferSource,
  );
  return JSON.parse(dec.decode(pt)) as CredentialEntry;
}

function lockVault(): void {
  vaultKey = null;
  if (vaultKeyRaw) vaultKeyRaw.fill(0);
  vaultKeyRaw = null;
}

const CATEGORIES: CredentialCategory[] = ["login", "secure-note", "card", "identity", "api-key", "wifi"];
const SAMPLE_WORDS = [
  "Atlas", "Beacon", "Cobalt", "Delta", "Ember", "Falcon", "Garnet", "Harbor", "Indigo",
  "Juniper", "Kestrel", "Lumen", "Meridian", "Nimbus", "Onyx", "Praxis", "Quartz", "Ridge",
  "Solstice", "Tundra", "Umber", "Vertex", "Willow", "Xenon", "Yonder", "Zephyr",
];
const SAMPLE_HOSTS = ["example.com", "mail.example.org", "cloud.example.net", "shop.example.io", "vpn.example.com"];
const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";

function randomToken(len: number): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += PASSWORD_ALPHABET[bytes[i] % PASSWORD_ALPHABET.length];
  return out;
}

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

/** Synthetic dataset, real AES-GCM encryption. Bench/dev only. */
function makeSyntheticEntry(i: number): CredentialEntry {
  const word = pick(SAMPLE_WORDS, i);
  const category = pick(CATEGORIES, i);
  const host = pick(SAMPLE_HOSTS, i * 7);
  const now = Date.now();
  return {
    id: `seed-${i.toString().padStart(6, "0")}`,
    title: `${word} ${category === "login" ? "Account" : category} ${i}`,
    username: `user${i}.${word.toLowerCase()}@${host}`,
    password: randomToken(20),
    url: `https://${word.toLowerCase()}.${host}/`,
    notes: `Synthetic credential #${i} for benchmarking. Not a real secret.`,
    tags: [word.toLowerCase(), category, `group-${i % 25}`],
    category,
    favorite: i % 97 === 0,
    folder: `Folder ${i % 10}`,
    createdAt: now - i * 1000,
    updatedAt: now - i * 500,
  };
}

async function seed(count: number): Promise<{ header: VaultHeader; entries: CredentialEntry[]; records: EncryptedRecord[] }> {
  // Fresh vault with a documented NON-PRODUCTION password.
  const rawVaultKey = randomBytes(32);
  const header = await wrapVaultKey(rawVaultKey, SEED_PASSWORD);
  await setVaultKeyFromRaw(rawVaultKey);
  rawVaultKey.fill(0);

  const entries: CredentialEntry[] = [];
  const records: EncryptedRecord[] = [];
  const BATCH = 250; // yield between batches; worker stays responsive
  for (let start = 0; start < count; start += BATCH) {
    const end = Math.min(count, start + BATCH);
    for (let i = start; i < end; i++) {
      const entry = makeSyntheticEntry(i);
      entries.push(entry);
      records.push(await encryptEntry(entry));
    }
    await new Promise((r) => setTimeout(r, 0));
  }
  return { header, entries, records };
}

/** Documented non-production seed password for benchmark/demo builds ONLY. */
export const SEED_PASSWORD = "benchmark-only-not-a-real-vault";

self.onmessage = async (ev: MessageEvent<{ id: number; req: CryptoRequest }>) => {
  const { id, req } = ev.data;
  const send = (res: CryptoResponse) =>
    (self as unknown as { postMessage: (m: unknown) => void }).postMessage({ id, res });
  try {
    switch (req.kind) {
      case "create-vault":
        send({ ok: true, kind: "vault-created", header: await createVault(req.password) });
        break;
      case "unlock":
        await unlockVault(req.password, req.header);
        send({ ok: true, kind: "unlocked" });
        break;
      case "lock":
        lockVault();
        send({ ok: true, kind: "locked" });
        break;
      case "encrypt-entry":
        send({ ok: true, kind: "encrypted", record: await encryptEntry(req.entry) });
        break;
      case "decrypt-entry":
        send({ ok: true, kind: "decrypted", entry: await decryptEntry(req.record) });
        break;
      case "decrypt-entries": {
        const entries: CredentialEntry[] = [];
        for (const record of req.records) entries.push(await decryptEntry(record));
        send({ ok: true, kind: "decrypted-entries", entries });
        break;
      }
      case "seed": {
        const { header, entries, records } = await seed(req.count);
        send({ ok: true, kind: "seeded", header, entries, records });
        break;
      }
      case "rekey": {
        if (!vaultKeyRaw) throw new Error("Vault is locked.");
        send({ ok: true, kind: "rekeyed", header: await wrapVaultKey(vaultKeyRaw, req.password) });
        break;
      }
    }
  } catch (err) {
    send({ ok: false, kind: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
