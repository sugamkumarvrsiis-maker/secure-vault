---
name: vault-recovery
description: Recover or protect SecureVault local data after accidental wipe/demo seeding. Use when vault data is missing, when `?tms` demo mode was opened on a real vault, or when adding backup/restore safeguards.
---

# Vault Recovery (SecureVault)

## Where data lives
- Encrypted vault is stored in browser IndexedDB database `securevault` (stores: `meta`, `records`, `backup`).
- Only encrypted records/header are stored. Master password is never stored and cannot be recovered.

## If data is missing now
1. Open the app normally (no `?tms`): `http://localhost:4173/`.
2. On the unlock screen, try **Restore last auto-backup**.
3. Or use **Restore backup file** and select a previously exported `securevault-backup-*.json`.
4. After restore, unlock with the **original master password** (backup is still encrypted).

If no backup file exists and no auto-backup snapshot was created before the wipe, encrypted data cannot be reconstructed by code.

## Built-in safeguards (current code)
- `?tms` demo mode must NOT wipe an existing vault. `seedTmsDemo()` refuses when a vault header exists unless explicitly forced.
- Settings has **Export backup**, **Restore backup**, **Restore last auto-backup**.
- Unlock screen also has restore controls for recovery when locked out/missing data.
- `clearAll()` saves an encrypted local auto-backup snapshot before clearing (best effort).
- Destructive actions require explicit confirmation.

## When changing demo/reset flows
- Never call `db.clearAll()` or seed demo data on page load when real data may exist.
- Gate destructive URL params behind an explicit user action/confirmation.
- Preserve export/import/auto-backup behavior.
- Keep backups encrypted-only (VaultSnapshot: header + encrypted records). Never export plaintext.

## Verify
- `npm run build`
- Manual: create vault + entry, export backup, clear, restore backup, unlock with original password.
