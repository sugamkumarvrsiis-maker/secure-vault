import { AnimatePresence, motion } from "framer-motion";
import { memo, useRef, useState } from "react";
import { Button } from "../components/Button";
import { pageVariants } from "../motion/variants";
import { useVaultStore } from "../state/vaultStore";

/** Unlock / create vault. Page transition 200ms. */
export const UnlockScreen = memo(function UnlockScreen() {
  const status = useVaultStore((s) => s.status);
  const error = useVaultStore((s) => s.error);
  const hasVault = useVaultStore((s) => s.header !== null);
  const unlock = useVaultStore((s) => s.unlock);
  const createVault = useVaultStore((s) => s.createVault);
  const restoreBackup = useVaultStore((s) => s.restoreBackup);
  const restoreLastBackup = useVaultStore((s) => s.restoreLastBackup);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const creating = !hasVault;
  const shownError = localError ?? error;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (creating) {
      if (password.length < 8) {
        setLocalError("Master password must be at least 8 characters.");
        return;
      }
      if (password !== confirm) {
        setLocalError("Passwords do not match.");
        return;
      }
    }
    setBusy(true);
    try {
      if (creating) await createVault(password);
      else await unlock(password);
      setPassword("");
      setConfirm("");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="unlock"
        className="sv-unlock"
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <form className="sv-unlock__card" onSubmit={onSubmit} aria-labelledby="unlock-title">
          <span className="sv-unlock__logo" aria-hidden="true">
            SV
          </span>
          <h1 id="unlock-title" style={{ margin: "0 0 4px", fontSize: 20, letterSpacing: "-0.01em" }}>
            {creating ? "Create your vault" : "Unlock SecureVault"}
          </h1>
          <p style={{ margin: "0 0 16px", color: "var(--sv-text-tertiary)", fontSize: 13 }}>
            {creating
              ? "Choose a strong master password. It never leaves this device."
              : "Enter your master password to decrypt your vault."}
          </p>

          <label className="sv-label" htmlFor="master-password">
            Master password
          </label>
          <input
            id="master-password"
            className="sv-input"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoFocus
            disabled={busy || status === "busy"}
          />

          {creating && (
            <>
              <label className="sv-label" htmlFor="master-confirm">
                Confirm password
              </label>
              <input
                id="master-confirm"
                className="sv-input"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                disabled={busy || status === "busy"}
              />
            </>
          )}

          {shownError && (
            <p role="alert" style={{ color: "var(--sv-danger)", fontSize: 12, marginTop: 12, marginBottom: 0 }}>
              {shownError}
            </p>
          )}

          <Button
            variant="primary"
            type="submit"
            disabled={busy || status === "busy" || password.length === 0}
            style={{ width: "100%", marginTop: 18, height: 36 }}
          >
            {busy || status === "busy" ? "Deriving key…" : creating ? "Create vault" : "Unlock"}
          </Button>

          {/* Security state as text, not animation (Section 6) */}
          <p style={{ color: "var(--sv-text-tertiary)", fontSize: 11, textAlign: "center", marginTop: 14 }}>
            AES-256-GCM · key derived with PBKDF2-SHA256 · nothing leaves your device
          </p>

          <div style={{ marginTop: 14, borderTop: "1px solid var(--sv-separator)", paddingTop: 12 }}>
            <p style={{ color: "var(--sv-text-tertiary)", fontSize: 12, margin: "0 0 8px" }}>
              Data recovery (encrypted backup)
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy || status === "busy"}>
                Restore backup file
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busy || status === "busy"}
                onClick={async () => {
                  setLocalError(null);
                  setRestoreMsg(null);
                  const ok = await restoreLastBackup();
                  setRestoreMsg(ok ? "Last local auto-backup restored. Enter your master password to unlock." : "No local auto-backup found.");
                }}
              >
                Restore last auto-backup
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                setLocalError(null);
                setRestoreMsg(null);
                try {
                  const snap = JSON.parse(await f.text());
                  if (!window.confirm("Restore this encrypted backup? Current vault data will be replaced.")) return;
                  await restoreBackup(snap);
                  setRestoreMsg("Backup restored. Enter your master password to unlock.");
                } catch (err) {
                  setLocalError(err instanceof Error ? err.message : String(err));
                }
              }}
            />
            {restoreMsg && (
              <p role="status" style={{ color: "var(--sv-text-secondary)", fontSize: 12, marginTop: 8, marginBottom: 0 }}>
                {restoreMsg}
              </p>
            )}
          </div>
        </form>
      </motion.div>
    </AnimatePresence>
  );
});
