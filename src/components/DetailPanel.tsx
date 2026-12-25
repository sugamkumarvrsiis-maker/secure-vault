import { memo, useCallback, useState } from "react";
import type { CredentialEntry } from "../crypto/types";
import { CopyButton } from "./CopyButton";
import { RustDeskConnect } from "../features/RustDeskConnect";
import { IconEye, IconEyeOff, IconStar } from "./icons/Icons";

interface Props {
  entry: CredentialEntry | null;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
}

/** Detail panel â€” 180ms (Section 2). */
export const DetailPanel = memo(function DetailPanel({ entry, onToggleFavorite, onClose }: Props) {
  return (
    <aside className="sv-detail" aria-label="Credential details">
      <div className="sv-detail__inner">
        {entry ? (
          <DetailContent entry={entry} onToggleFavorite={onToggleFavorite} onClose={onClose} />
        ) : (
          <div className="sv-empty">Select a credential to view details.</div>
        )}
      </div>
    </aside>
  );
});

function DetailContent({
  entry,
  onToggleFavorite,
  onClose,
}: {
  entry: CredentialEntry;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
}) {
  const [revealPassword, setRevealPassword] = useState(false);
  const toggleFavorite = useCallback(() => onToggleFavorite(entry.id), [onToggleFavorite, entry.id]);
  const isSite = entry.category === "tms-site" || entry.category === "atms-site";

  return (
    <>
      <div className="sv-detail__header">
        <span className="sv-row__icon" style={{ width: 40, height: 40 }} aria-hidden="true">
          {(entry.title.trim()[0] ?? "?").toUpperCase()}
        </span>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 className="sv-detail__title">{entry.title}</h2>
          <div className="sv-detail__subtitle">{entry.category}</div>
        </div>
        <button
          type="button"
          className="sv-icon-btn"
          aria-label={entry.favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={entry.favorite}
          onClick={toggleFavorite}
        >
          <IconStar width={15} height={15} fill={entry.favorite ? "currentColor" : "none"} />
        </button>
        <button type="button" className="sv-icon-btn" aria-label="Close details" onClick={onClose}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Security state conveyed by icon + text, never animation alone (Sec. 6) */}
      <div style={{ marginBottom: 12 }}>
        <span className="sv-secure-badge">
          <span className="sv-secure-badge__dot" aria-hidden="true" />
          AES-256-GCM encrypted
        </span>
      </div>

      {!isSite && entry.username && (
        <Field label="Username">
          <span>{entry.username}</span>
          <CopyButton value={entry.username} label="username" />
        </Field>
      )}

      {!isSite && entry.password && (
        <Field label="Password">
          <span style={{ letterSpacing: revealPassword ? "normal" : "0.18em" }}>
            {revealPassword ? entry.password : "â€¢".repeat(Math.min(12, entry.password.length || 8))}
          </span>
          <button
            type="button"
            className="sv-icon-btn"
            aria-label={revealPassword ? "Hide password" : "Reveal password"}
            aria-pressed={revealPassword}
            onClick={() => setRevealPassword((v) => !v)}
          >
            {revealPassword ? <IconEyeOff width={14} height={14} /> : <IconEye width={14} height={14} />}
          </button>
          <CopyButton value={entry.password} label="password" />
        </Field>
      )}

      {!isSite && entry.url && (
        <Field label="Website">
          <span>{entry.url}</span>
          <CopyButton value={entry.url} label="website" />
        </Field>
      )}

      {entry.tags.length > 0 && (
        <Field label="Tags">
          <span>{entry.tags.join(", ")}</span>
        </Field>
      )}

      {(entry.tms || entry.atms) && <TmsSection tms={(entry.tms ?? entry.atms)!} label={entry.category === "atms-site" ? "ATMS Site" : "TMS Site"} />}
      {(entry.tms ?? entry.atms) && ((entry.tms ?? entry.atms)!.rustDeskId || (entry.tms ?? entry.atms)!.rustDeskPassword) && (
        <RustDeskConnect id={(entry.tms ?? entry.atms)!.rustDeskId} password={(entry.tms ?? entry.atms)!.rustDeskPassword} />
      )}

      {entry.notes && (
        <Field label="Notes">
          <span style={{ fontFamily: "var(--sv-font)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{entry.notes}</span>
        </Field>
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="sv-field">
      <span className="sv-field__label">{label}</span>
      <div className="sv-field__value">{children}</div>
    </div>
  );
}

function TmsSection({ tms, label }: { tms: NonNullable<CredentialEntry["tms"]>; label: string }) {
  const rows: { label: string; value: string; secret?: boolean }[] = [
    { label: "Plaza Name", value: tms.plazaName },
    { label: "Project Code", value: tms.projectCode },
    { label: "Status", value: tms.status },
    { label: "Server Password", value: tms.serverPassword, secret: true },
    { label: "Lane & Reporting PC Password", value: tms.laneReportingPcPassword, secret: true },
    { label: "Ultraviewer ID", value: tms.ultraViewerId },
    { label: "Ultraviewer Password", value: tms.ultraViewerPassword, secret: true },
    { label: "AnyDesk ID", value: tms.anyDeskId },
    { label: "AnyDesk Password", value: tms.anyDeskPassword, secret: true },
    { label: "RustDesk ID", value: tms.rustDeskId },
    { label: "RustDesk Password", value: tms.rustDeskPassword, secret: true },
    { label: "Router & Firewall IP", value: tms.routerFirewallIp },
    { label: "Router UserName", value: tms.routerUsername },
    { label: "Router Password", value: tms.routerPassword, secret: true },
    { label: "NVR IP", value: tms.nvrIp },
    { label: "NVR UserName", value: tms.nvrUsername },
    { label: "NVR Password", value: tms.nvrPassword, secret: true },
    { label: "Antivirus", value: tms.antivirus },
    { label: "Remarks", value: tms.remarks },
  ];
  return (
    <section aria-label={`${label} details`}>
      <div className="sv-nav__label" style={{ padding: "8px 4px 4px" }}>{label}</div>
      {rows.filter((r) => r.value).map((r) => (
        <Field key={r.label} label={r.label}>
          <SecretOrText value={r.value} secret={r.secret} />
          <CopyButton value={r.value} label={r.label} />
        </Field>
      ))}
    </section>
  );
}

function SecretOrText({ value, secret }: { value: string; secret?: boolean }) {
  const [show, setShow] = useState(false);
  if (!secret) return <span>{value}</span>;
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 6, flex: 1, minWidth: 0 }}>
      <span style={{ letterSpacing: show ? "normal" : "0.18em" }}>{show ? value : "â€¢".repeat(Math.min(12, value.length || 8))}</span>
      <button type="button" className="sv-icon-btn" aria-label={show ? "Hide" : "Reveal"} aria-pressed={show} onClick={() => setShow((v) => !v)}>
        {show ? <IconEyeOff width={12} height={12} /> : <IconEye width={12} height={12} />}
      </button>
    </span>
  );
}
