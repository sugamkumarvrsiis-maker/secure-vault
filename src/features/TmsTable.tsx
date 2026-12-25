import { memo } from "react";
import type { CredentialEntry, TmsSite } from "../crypto/types";
import { CopyButton } from "../components/CopyButton";
import { TMS_COLUMNS, type TmsColumnKey } from "./TmsColumns";

/** TMS/ATMS table with all (visible) columns. Horizontal scroll; secrets hidden. */
export const TmsTable = memo(function TmsTable({
  entries,
  visible,
  selectedId,
  onSelect,
}: {
  entries: CredentialEntry[];
  visible: Set<TmsColumnKey>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const cols = TMS_COLUMNS.filter((c) => visible.has(c.key));
  return (
    <div className="sv-list-scroll" style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", width: "max-content", minWidth: "100%", fontSize: 12 }}>
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={`${c.key}-${i}`} style={th}>
                {c.label}{c.secret ? " 🔒" : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr
              key={e.id}
              aria-selected={selectedId === e.id}
              onClick={() => onSelect(e.id)}
              style={{ cursor: "pointer", background: selectedId === e.id ? "var(--sv-selection)" : "transparent" }}
            >
              {cols.map((c, i) => (
                <Cell key={`${c.key}-${i}`} site={e.tms ?? e.atms} col={c.key} secret={c.secret} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {entries.length === 0 && <div className="sv-empty">No sites.</div>}
    </div>
  );
});

function Cell({ site, col, secret }: { site?: TmsSite; col: TmsColumnKey; secret: boolean }) {
  const raw = (site?.[col] as string) ?? "";
  return (
    <td style={td}>
      <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {secret ? (raw ? "••••••" : "") : raw}
        </span>
        {raw && <CopyButton value={raw} label={col} />}
      </span>
    </td>
  );
}

const th: React.CSSProperties = {
  position: "sticky", top: 0, zIndex: 1, textAlign: "left", whiteSpace: "nowrap",
  padding: "8px 10px", background: "var(--sv-surface)", borderBottom: "1px solid var(--sv-border)",
  color: "var(--sv-text-secondary)", fontWeight: 600,
};
const td: React.CSSProperties = { padding: "6px 10px", borderBottom: "1px solid var(--sv-separator)", whiteSpace: "nowrap" };
