import { memo, useEffect, useRef, useState } from "react";

/** All TMS sheet columns. */
export const TMS_COLUMNS = [
  { key: "plazaName", label: "Plaza Name", secret: false },
  { key: "projectCode", label: "Project Code", secret: false },
  { key: "status", label: "Status", secret: false },
  { key: "serverPassword", label: "Server Password", secret: true },
  { key: "laneReportingPcPassword", label: "Lane and Reporting - PC Password", secret: true },
  { key: "ultraViewerId", label: "Ultraviewer ID", secret: false },
  { key: "ultraViewerPassword", label: "Password", secret: true },
  { key: "anyDeskId", label: "AnyDesk ID", secret: false },
  { key: "anyDeskPassword", label: "Password", secret: true },
  { key: "rustDeskId", label: "RustDesk ID", secret: false },
  { key: "rustDeskPassword", label: "Password", secret: true },
  { key: "routerFirewallIp", label: "Router & Firewall IP", secret: false },
  { key: "routerUsername", label: "UserName", secret: false },
  { key: "routerPassword", label: "Password", secret: true },
  { key: "nvrIp", label: "NVR IP", secret: false },
  { key: "nvrUsername", label: "UserName", secret: false },
  { key: "nvrPassword", label: "Password", secret: true },
  { key: "antivirus", label: "Antivirus", secret: false },
  { key: "remarks", label: "Remarks", secret: false },
] as const;

export type TmsColumnKey = (typeof TMS_COLUMNS)[number]["key"];

export const ALL_TMS_KEYS: TmsColumnKey[] = TMS_COLUMNS.map((c) => c.key);

/** Menu-bar "Columns" dropdown listing every TMS/ATMS column; toggle visibility. */
export const TmsColumnsMenu = memo(function TmsColumnsMenu({
  visible,
  onToggle,
}: {
  visible: Set<TmsColumnKey>;
  onToggle: (k: TmsColumnKey) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        className="sv-btn sv-btn--secondary"
        style={{ height: 28 }}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Columns ({visible.size}/{TMS_COLUMNS.length})
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Site columns"
          style={{
            position: "absolute", top: 34, right: 0, zIndex: 200, minWidth: 260, maxHeight: 360, overflowY: "auto",
            background: "var(--sv-surface-raised)", border: "1px solid var(--sv-border)", borderRadius: 8,
            boxShadow: "var(--sv-shadow-md)", padding: 6,
          }}
        >
          {TMS_COLUMNS.map((c, i) => (
            <label
              key={`${c.key}-${c.label}-${i}`}
              role="menuitemcheckbox"
              aria-checked={visible.has(c.key)}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", borderRadius: 6, cursor: "pointer", fontSize: 12 }}
            >
              <input type="checkbox" checked={visible.has(c.key)} onChange={() => onToggle(c.key)} />
              <span>{c.label}{c.secret ? " 🔒" : ""}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
});
