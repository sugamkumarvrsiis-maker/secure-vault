/** Credential data model. */
export type CredentialCategory =
  | "login"
  | "secure-note"
  | "card"
  | "identity"
  | "api-key"
  | "wifi"
  | "tms-site"
  | "atms-site";

export interface CredentialEntry {
  id: string;
  title: string;
  username: string;
  /** Secret. Kept in memory only while unlocked; encrypted at rest. */
  password: string;
  url: string;
  notes: string;
  /** TOTP secret (base32), optional. Never sent anywhere. */
  totp?: string;
  /** TMS site record. All fields encrypted at rest. */
  tms?: TmsSite;
  /** ATMS site record. All fields encrypted at rest. */
  atms?: TmsSite;
  tags: string[];
  category: CredentialCategory;
  favorite: boolean;
  folder?: string;
  createdAt: number;
  updatedAt: number;
}

/** At-rest representation. Only this is persisted. */
export interface EncryptedRecord {
  id: string;
  /** base64 AES-GCM IV (96-bit, unique per record per encryption) */
  iv: string;
  /** base64 ciphertext (AES-256-GCM, includes auth tag) */
  ciphertext: string;
  /** schema version for forward migration */
  v: number;
}

/** Persisted vault header. Contains no plaintext secrets. */
export interface VaultHeader {
  version: number;
  /** base64 PBKDF2 salt */
  kdfSalt: string;
  /** PBKDF2 iterations */
  kdfIterations: number;
  kdf: "PBKDF2-SHA256";
  cipher: "AES-256-GCM";
  /** vault key wrapped (AES-GCM) with KEK derived from master password */
  wrappedVaultKey: { iv: string; ciphertext: string };
  createdAt: number;
}

export type CryptoRequest =
  | { kind: "create-vault"; password: string }
  | { kind: "unlock"; password: string; header: VaultHeader }
  | { kind: "lock" }
  | { kind: "encrypt-entry"; entry: CredentialEntry }
  | { kind: "decrypt-entry"; record: EncryptedRecord }
  | { kind: "decrypt-entries"; records: EncryptedRecord[] }
  | { kind: "seed"; count: number }
  | { kind: "rekey"; password: string };

export type CryptoResponse =
  | { ok: true; kind: "vault-created"; header: VaultHeader }
  | { ok: true; kind: "unlocked" }
  | { ok: true; kind: "locked" }
  | { ok: true; kind: "encrypted"; record: EncryptedRecord }
  | { ok: true; kind: "decrypted"; entry: CredentialEntry }
  | { ok: true; kind: "decrypted-entries"; entries: CredentialEntry[] }
  | { ok: true; kind: "seeded"; header: VaultHeader; entries: CredentialEntry[]; records: EncryptedRecord[] }
  | { ok: true; kind: "rekeyed"; header: VaultHeader }
  | { ok: false; kind: "error"; message: string };

/** Default PBKDF2 work factor. OWASP-recommended ≥600k for SHA-256. */
export const PBKDF2_ITERATIONS = 600_000;
export const VAULT_FORMAT_VERSION = 1;

/**
 * TMS site inventory + credentials.
 * Column names match the TMS sheet. Secret fields are encrypted at rest;
 * nothing here is ever persisted in plaintext or sent over the network.
 */
export interface TmsSite {
  plazaName: string;
  projectCode: string;
  status: string;
  /** secret */
  serverPassword: string;
  /** Lane and Reporting - PC Password (secret) */
  laneReportingPcPassword: string;
  /** Ultraviewer ID */
  ultraViewerId: string;
  /** Ultraviewer Password (secret) */
  ultraViewerPassword: string;
  /** AnyDesk ID */
  anyDeskId: string;
  /** AnyDesk Password (secret) */
  anyDeskPassword: string;
  /** RustDesk ID */
  rustDeskId: string;
  /** RustDesk Password (secret) */
  rustDeskPassword: string;
  /** Router & Firewall IP */
  routerFirewallIp: string;
  /** Router & Firewall username */
  routerUsername: string;
  /** Router & Firewall password (secret) */
  routerPassword: string;
  /** NVR IP */
  nvrIp: string;
  /** NVR username */
  nvrUsername: string;
  /** NVR password (secret) */
  nvrPassword: string;
  antivirus: string;
  remarks: string;
}

export function emptyTmsSite(): TmsSite {
  return {
    plazaName: "", projectCode: "", status: "", serverPassword: "",
    laneReportingPcPassword: "", ultraViewerId: "", ultraViewerPassword: "",
    anyDeskId: "", anyDeskPassword: "", rustDeskId: "", rustDeskPassword: "", routerFirewallIp: "", routerUsername: "",
    routerPassword: "", nvrIp: "", nvrUsername: "", nvrPassword: "",
    antivirus: "", remarks: "",
  };
}
