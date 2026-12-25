import { memo, useState } from "react";
import { CopyButton } from "../components/CopyButton";

/**
 * RustDesk safe handoff.
 *
 * IMPORTANT honesty + security boundaries:
 *  - SecureVault is a browser app; it CANNOT spawn `rustdesk.exe`. It cannot
 *    itself initiate/accept a RustDesk connection and cannot verify remote
 *    reachability.
 *  - We do NOT pass RustDesk Password on any CLI/env/URI, never auto-fill a
 *    remote login, never auto-connect, and never log/capture secrets.
 *  - ID + password are revealed/copied only on explicit click (password
 *    requires explicit reveal; clipboard is not read by us).
 *  - Actually launching native RustDesk + connecting must be done separately
 *    (OpenCode `desktop-control`, or you) with explicit per-action approval;
 *    remote machine must already be reachable and you must connect.
 */
export const RustDeskConnect = memo(function RustDeskConnect({
  id,
  password,
}: {
  id: string;
  password: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [reveal, setReveal] = useState(false);

  if (!id && !password) return null;

  return (
    <div style={{ border: "1px solid var(--sv-border)", borderRadius: 8, padding: 10, marginBottom: 12, background: "var(--sv-bg-subtle)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <strong style={{ fontSize: 12 }}>RustDesk remote</strong>
        <span className="sv-secure-badge" title="Stored encrypted; not auto-connected">
          <span className="sv-secure-badge__dot" aria-hidden="true" /> encrypted
        </span>
      </div>

      {!confirming ? (
        <button type="button" className="sv-btn sv-btn--primary" style={{ marginTop: 8, width: "100%" }} onClick={() => setConfirming(true)}>
          Connect RustDesk…
        </button>
      ) : (
        <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
          <p role="note" style={{ fontSize: 11, color: "var(--sv-text-tertiary)", margin: 0 }}>
            SecureVault <strong>can't open RustDesk or connect remotely itself</strong>. Copy credentials and connect in RustDesk, or approve `desktop-control` separately. Nothing is sent automatically; password isn't logged or put on a command line.
          </p>

          <FieldRow label="RustDesk ID" value={id} secret={false} />
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 11, color: "var(--sv-text-tertiary)", flex: 1 }}>RustDesk Password 🔒</span>
            <button type="button" className="sv-btn sv-btn--ghost" style={{ height: 24, fontSize: 11 }} aria-pressed={reveal} onClick={() => setReveal((v) => !v)}>
              {reveal ? "hide" : "reveal"}
            </button>
            <span style={{ fontFamily: "var(--sv-font-mono)", fontSize: 12, letterSpacing: reveal ? "normal" : "0.18em", flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
              {reveal ? password || "—" : password ? "•".repeat(8) : "—"}
            </span>
            {password && <CopyButton value={password} label="RustDesk password" />}
          </div>

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button type="button" className="sv-btn sv-btn--ghost" style={{ height: 28 }} onClick={() => { setConfirming(false); setReveal(false); }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
});

function FieldRow({ label, value, secret }: { label: string; value: string; secret: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 11, color: "var(--sv-text-tertiary)", flex: 1 }}>{label}{secret ? " 🔒" : ""}</span>
      <span style={{ fontFamily: "var(--sv-font-mono)", fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{value || "—"}</span>
      {value && <CopyButton value={value} label={label} />}
    </div>
  );
}
