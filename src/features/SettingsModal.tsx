import { memo, useEffect, useRef, useState } from "react";
import { Modal } from "../components/Modal";
import { Button } from "../components/Button";
import { useUiStore } from "../state/uiStore";
import { useSystemReducedMotion } from "../motion/useReducedMotion";
import { useThemeStore, type ThemeMode } from "../state/themeStore";
import { useVaultStore } from "../state/vaultStore";

/** Settings modal — 150ms. Reduced-motion controls (Section 6). */
export const SettingsModal = memo(function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reducedMotion = useUiStore((s) => s.reducedMotion);
  const clearAll = useVaultStore((s) => s.clearAll);
  const seedTmsDemo = useVaultStore((s) => s.seedTmsDemo);
  const exportBackup = useVaultStore((s) => s.exportBackup);
  const restoreBackup = useVaultStore((s) => s.restoreBackup);
  const restoreLastBackup = useVaultStore((s) => s.restoreLastBackup);
  const setReducedMotion = useUiStore((s) => s.setReducedMotion);
  const systemReduced = useSystemReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  if (!mounted) return null;

  return (
    <Modal open={open} onClose={onClose} title="Settings">
      <div className="sv-modal__body">
        <h3 style={{ margin: "12px 0 6px", fontSize: 13 }}>Appearance</h3>
        <ThemePicker />

        <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>Accessibility</h3>

        <label style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
          />
          <span>
            <strong>Reduced motion</strong>
            <br />
            <span style={{ color: "var(--sv-text-tertiary)", fontSize: 12 }}>
              Disable non-essential animation. Applied on top of your Windows setting.
            </span>
          </span>
        </label>

        <p style={{ color: "var(--sv-text-tertiary)", fontSize: 12, marginTop: 4 }}>
          Windows reduced-motion preference is currently{" "}
          <strong>{systemReduced ? "ON" : "OFF"}</strong>
          {systemReduced ? " — animations are already minimized." : "."}
        </p>

        <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>Motion timing</h3>
        <p style={{ color: "var(--sv-text-tertiary)", fontSize: 12, margin: 0 }}>
          Sidebar 180ms · Detail 180ms · Modal 150ms · Page 200ms · Hover 100ms · Press 80ms · Search 120ms.
          Transform + opacity only; reduced-motion overrides all.
        </p>

        <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>Data</h3>
        <div style={{ display: "flex", gap: 8, margin: "6px 0", flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={async () => {
            try {
              const snap = await exportBackup();
              const blob = new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = `securevault-backup-${new Date().toISOString().slice(0,19).replace(/[:T]/g,"-")}.json`;
              a.click();
              URL.revokeObjectURL(a.href);
              setDataMsg("Encrypted backup exported.");
            } catch (e) { setDataMsg(e instanceof Error ? e.message : String(e)); }
          }}>Export backup</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>Restore backup</Button>
          <Button variant="secondary" onClick={async () => {
            const ok = await restoreLastBackup();
            setDataMsg(ok ? "Last local auto-backup restored. Unlock with your master password." : "No local auto-backup found.");
          }}>Restore last auto-backup</Button>
        </div>
        <input ref={fileRef} type="file" accept="application/json" style={{ display: "none" }} onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const snap = JSON.parse(await f.text());
            if (!window.confirm("Restore this backup? Current encrypted vault/records will be replaced.")) return;
            await restoreBackup(snap);
            setDataMsg("Backup restored. Unlock with your master password.");
          } catch (err) { setDataMsg(err instanceof Error ? err.message : String(err)); }
        }} />
        <div style={{ display: "flex", gap: 8, margin: "6px 0", flexWrap: "wrap" }}>
          <Button variant="secondary" onClick={() => { if (window.confirm("Clear ALL records and seed exactly 5 synthetic TMS demo sites? This cannot be undone.")) void seedTmsDemo({ force: true }); }}>Clear & seed 5 TMS</Button>
          <Button variant="danger" onClick={() => { if (window.confirm("Delete EVERYTHING (encrypted vault + records)? A local encrypted auto-backup will be saved first.")) { void clearAll(); onClose(); } }}>Clear all records</Button>
        </div>
        {dataMsg && <p role="status" style={{ color: "var(--sv-text-secondary)", fontSize: 12, margin: "4px 0" }}>{dataMsg}</p>}
        <p style={{ color: "var(--sv-text-tertiary)", fontSize: 12, margin: "0 0 4px" }}>Backups contain encrypted data only (no plaintext). Restoring requires the original master password. Clearing saves a local auto-backup first.</p>

        <h3 style={{ margin: "16px 0 6px", fontSize: 13 }}>Security</h3>
        <p style={{ color: "var(--sv-text-tertiary)", fontSize: 12, margin: 0 }}>
          AES-256-GCM, PBKDF2-SHA256 (600,000 iterations) · keys held in a Web Worker, encrypted-at-rest. Security state is shown with icons + text, never animation alone.
        </p>
      </div>
      <div className="sv-modal__actions">
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
});

function ThemePicker() {
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const opts: [ThemeMode, string][] = [["system", "System"], ["light", "Light"], ["dark", "Dark"]];
  return (
    <>
    <div role="radiogroup" aria-label="Theme" style={{ display: "flex", gap: 6, margin: "6px 0" }}>
      {opts.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={mode === v}
          className={mode === v ? "sv-btn sv-btn--primary" : "sv-btn sv-btn--secondary"}
          style={{ height: 30, flex: 1 }}
          onClick={() => setMode(v)}
        >
          {label}
        </button>
      ))}
    </div>
    <p style={{ color: "var(--sv-text-tertiary)", fontSize: 12, margin: "0 0 4px" }}>
      Simpler, flatter, high-contrast. System follows your Windows light/dark setting.
    </p>
    </>
  );
}
