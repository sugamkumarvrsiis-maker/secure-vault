# Security

SecureVault never trades encryption or security for performance (final
requirement). Performance work targets rendering, scheduling, and structure —
never weakening cryptography.

## Cryptography

- **Cipher:** AES-256-GCM (Web Crypto `crypto.subtle`). Authenticated
  encryption; tampering with a record or header fails decryption.
- **Nonce:** fresh 96-bit random IV per encryption (`crypto.getRandomValues`),
  never reused for a key.
- **Vault key:** random 256-bit, generated per vault, imported
  **non-extractable**.
- **Key wrapping:** vault key wrapped (AES-GCM) with a key-encryption-key
  (KEK) derived from the master password.
- **KDF:** PBKDF2-SHA256, **600,000 iterations** (OWASP ≥600k), random 128-bit
  salt, password NFKC-normalized. (Argon2id would require a WASM dependency;
  PBKDF2 is the honest Web-Crypto-native choice.)
- **Wrong password:** AES-GCM unwrap auth failure → error; no plaintext.
- **No plaintext persistence:** only `EncryptedRecord` + `VaultHeader`
  (no secrets) in IndexedDB. Master password never stored; transient in memory.
- **Memory hygiene:** key material lives only inside the crypto Web Worker;
  `lock` drops key references and zeroizes retained raw key bytes; plaintext
  entries are cleared from the store on `lock`. Browser JS can't guarantee
  secure erasure; this minimizes exposure.
- **`rekey`:** re-wraps the existing vault key under a new master password;
  ciphertext records unchanged.

## Off the UI thread (Section 5)

All AES-GCM encrypt/decrypt + PBKDF2 run in `vaultCrypto.worker.ts`. The page
only sends plaintext *to* the worker to encrypt and receives ciphertext back;
**no key material is ever posted out**. IndexedDB async, in store actions, not
in React render. Search runs over an in-memory decrypted index (see note).

## Search & plaintext-in-memory trade-off (stated honestly)

To make search responsive with 10,000 encrypted records, decrypted entries are
held **in memory while unlocked** (this is what local-first password managers
do; encrypted-at-rest protects data on disk, not against a compromised running
process). Encrypted form remains the persisted source of truth. Search latency
is measured. `lock` clears memory.

## Benchmark / demo hooks (non-production only)

`?bench=1&seed=N` seeds N **synthetic** AES-GCM-encrypted records and exposes
the perf monitor (`window.__perf`) for measurement. Seed password
`benchmark-only-not-a-real-vault`, documented, **not a real vault**, in-memory
only, not persisted. Never use `?bench=1` with a real vault. The perf overlay
is dev-only; perf monitoring does not weaken crypto.

## Access control / hard lines

Read-only where appropriate; no network exfiltration; no telemetry; no animation
used to convey security state; reduced-motion never disables security
indicators. Built artifacts contain no secrets.
