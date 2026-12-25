import { memo, useState } from "react";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { emptyTmsSite, type TmsSite, type CredentialEntry } from "../crypto/types";
import { useVaultStore } from "../state/vaultStore";

type SecretKey = keyof Pick<
  TmsSite,
  | "serverPassword"
  | "laneReportingPcPassword"
  | "ultraViewerPassword"
  | "anyDeskPassword"
  | "routerPassword"
  | "nvrPassword"
>;

const STATUS_OPTIONS = ["", "Operational", "Maintenance", "Down", "Decommissioned", "Standby", "Unknown"];

type SiteKind = "tms-site" | "atms-site";

/**
 * TMS/ATMS site record. Schema matches TMS sheet.
 * Secrets encrypted in worker; nothing persisted in plaintext (Sec. final).
 */
export const TmsSiteModal = memo(function TmsSiteModal({
  open,
  onClose,
  initial,
  kind = "tms-site",
}: {
  open: boolean;
  onClose: () => void;
  initial?: CredentialEntry;
  kind?: SiteKind;
}) {
  const upsertEntry = useVaultStore((s) => s.upsertEntry);
  const resolvedKind: SiteKind = initial?.category === "atms-site" ? "atms-site" : initial?.category === "tms-site" ? "tms-site" : kind;
  const initialSite = resolvedKind === "atms-site" ? (initial?.atms ?? initial?.tms) : (initial?.tms ?? initial?.atms);
  const [a, setA] = useState<TmsSite>(() => ({ ...emptyTmsSite(), ...(initialSite ?? {}) }));
  const [busy, setBusy] = useState(false);
  const label = resolvedKind === "atms-site" ? "ATMS site" : "TMS site";

  function set<K extends keyof TmsSite>(k: K, v: TmsSite[K]) {
    setA((prev) => ({ ...prev, [k]: v }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!a.plazaName.trim() && !a.projectCode.trim()) return;
    setBusy(true);
    const now = Date.now();
    const entry: CredentialEntry = {
      id: initial?.id ?? crypto.randomUUID(),
      title: a.plazaName.trim() || a.projectCode.trim(),
      username: a.routerUsername || a.ultraViewerId || a.anyDeskId || "",
      password: a.serverPassword || a.laneReportingPcPassword || "",
      url: "",
      notes: a.remarks,
      tags: [resolvedKind === "atms-site" ? "atms" : "tms", a.status].filter(Boolean),
      category: resolvedKind,
      favorite: initial?.favorite ?? false,
      createdAt: initial?.createdAt ?? now,
      updatedAt: now,
      ...(resolvedKind === "atms-site" ? { atms: { ...a } } : { tms: { ...a } }),
    };
    try {
      await upsertEntry(entry); // encrypt + persist in worker, off UI thread
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={initial ? `Edit ${label}` : `New ${label}`}>
      <form onSubmit={onSubmit}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <T label="Plaza Name *" v={a.plazaName} on={(v) => set("plazaName", v)} />
          <T label="Project Code" v={a.projectCode} on={(v) => set("projectCode", v)} />

          <label className="sv-label" style={{ margin: 0 }}>
            Status
            <select className="sv-input" value={a.status} onChange={(e) => set("status", e.target.value)} style={{ marginTop: 4 }}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s || "—"}</option>
              ))}
            </select>
          </label>

          <S label="Antivirus" v={a.antivirus} on={(v) => set("antivirus", v)} />

          <h4 style={{ gridColumn: "1 / -1", margin: "8px 0 0", fontSize: 12, color: "var(--sv-text-tertiary)" }}>Server / PC</h4>
          <S label="Server Password" v={a.serverPassword} on={(v) => set("serverPassword", v)} secret />
          <S label="Lane & Reporting PC Password" v={a.laneReportingPcPassword} on={(v) => set("laneReportingPcPassword", v)} secret />

          <h4 style={{ gridColumn: "1 / -1", margin: "8px 0 0", fontSize: 12, color: "var(--sv-text-tertiary)" }}>Remote desktop (Ultraviewer / AnyDesk / RustDesk)</h4>
          <T label="Ultraviewer ID" v={a.ultraViewerId} on={(v) => set("ultraViewerId", v)} />
          <S label="Ultraviewer Password" v={a.ultraViewerPassword} on={(v) => set("ultraViewerPassword", v)} secret />
          <T label="AnyDesk ID" v={a.anyDeskId} on={(v) => set("anyDeskId", v)} />
          <S label="AnyDesk Password" v={a.anyDeskPassword} on={(v) => set("anyDeskPassword", v)} secret />
          <T label="RustDesk ID" v={a.rustDeskId} on={(v) => set("rustDeskId", v)} />
          <S label="RustDesk Password" v={a.rustDeskPassword} on={(v) => set("rustDeskPassword", v)} secret />

          <h4 style={{ gridColumn: "1 / -1", margin: "8px 0 0", fontSize: 12, color: "var(--sv-text-tertiary)" }}>Router & Firewall</h4>
          <T label="Router & Firewall IP" v={a.routerFirewallIp} on={(v) => set("routerFirewallIp", v)} />
          <T label="Router UserName" v={a.routerUsername} on={(v) => set("routerUsername", v)} />
          <S label="Router Password" v={a.routerPassword} on={(v) => set("routerPassword", v)} secret />

          <h4 style={{ gridColumn: "1 / -1", margin: "8px 0 0", fontSize: 12, color: "var(--sv-text-tertiary)" }}>NVR</h4>
          <T label="NVR IP" v={a.nvrIp} on={(v) => set("nvrIp", v)} />
          <T label="NVR UserName" v={a.nvrUsername} on={(v) => set("nvrUsername", v)} />
          <S label="NVR Password" v={a.nvrPassword} on={(v) => set("nvrPassword", v)} secret />

          <label className="sv-label" style={{ gridColumn: "1 / -1", margin: 0 }}>
            Remarks
            <textarea className="sv-input" style={{ height: 64, padding: 8, marginTop: 4 }} value={a.remarks} onChange={(e) => set("remarks", e.target.value)} />
          </label>
        </div>

        <p style={{ color: "var(--sv-text-tertiary)", fontSize: 11, marginTop: 10 }}>
          All fields AES-256-GCM encrypted at rest; secrets marked *encrypted*; never plaintext on disk or network.
        </p>

        <div className="sv-modal__actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={busy || (!a.plazaName.trim() && !a.projectCode.trim())}>
            {busy ? "Encrypting…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
});

function T({ label, v, on }: { label: string; v: string; on: (v: string) => void }) {
  return (
    <label className="sv-label" style={{ margin: 0 }}>
      {label}
      <input className="sv-input" value={v} onChange={(e) => on(e.target.value)} style={{ marginTop: 4 }} />
    </label>
  );
}

function S({ label, v, on, secret }: { label: string; v: string; on: (v: string) => void; secret?: boolean }) {
  return (
    <label className="sv-label" style={{ margin: 0 }}>
      {label}{secret ? " *encrypted*" : ""}
      <input className="sv-input" type={secret ? "password" : "text"} value={v} onChange={(e) => on(e.target.value)} style={{ marginTop: 4 }} autoComplete="off" />
    </label>
  );
}

export type { SecretKey };
