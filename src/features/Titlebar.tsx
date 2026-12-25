import { memo, useCallback } from "react";
import { IconSettings, IconSidebar, IconSearch, IconShield } from "../components/icons/Icons";
import { IconPlus } from "../components/icons/Icons";
import { TmsColumnsMenu } from "./TmsColumns";
import type { TmsColumnKey } from "./TmsColumns";
import { useUiStore } from "../state/uiStore";

interface Props {
  onOpenSettings: () => void;
  onNew: () => void;
  onNewTms: () => void;
  onNewAtms: () => void;
}

export const Titlebar = memo(function Titlebar({ onOpenSettings, onNew, onNewTms, onNewAtms }: Props) {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const searchQuery = useUiStore((s) => s.searchQuery);
  const setSearchQuery = useUiStore((s) => s.setSearchQuery);
  const categoryFilter = useUiStore((s) => s.categoryFilter);
  const tmsColumns = useUiStore((s) => s.tmsColumns);
  const toggleTmsColumn = useUiStore((s) => s.toggleTmsColumn);

  const onSearch = useCallback((e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value), [setSearchQuery]);

  return (
    <header className="sv-titlebar">
      <button
        type="button"
        className="sv-icon-btn"
        aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
        aria-pressed={sidebarOpen}
        onClick={toggleSidebar}
      >
        <IconSidebar />
      </button>
      <div className="sv-titlebar__brand">
        <span className="sv-titlebar__logo" aria-hidden="true">
          SV
        </span>
        <span>SecureVault</span>
      </div>

      <div className="sv-search" role="search">
        <span className="sv-search__icon" aria-hidden="true">
          <IconSearch width={14} height={14} />
        </span>
        <input
          type="search"
          placeholder="Search credentials…"
          aria-label="Search credentials"
          value={searchQuery}
          onChange={onSearch}
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      <div className="sv-titlebar__spacer" />

      <button type="button" className="sv-btn sv-btn--primary" onClick={onNew} style={{ height: 28 }}>
        <IconPlus width={14} height={14} /> New
      </button>

      {(categoryFilter === "tms-site" || categoryFilter === "atms-site") && (
        <TmsColumnsMenu visible={new Set(tmsColumns as TmsColumnKey[])} onToggle={(k) => toggleTmsColumn(k)} />
      )}

      <button type="button" className="sv-btn sv-btn--secondary" onClick={onNewTms} style={{ height: 28 }} title="New TMS site">
        TMS
      </button>
      <button type="button" className="sv-btn sv-btn--secondary" onClick={onNewAtms} style={{ height: 28 }} title="New ATMS site">
        ATMS
      </button>

      <button type="button" className="sv-icon-btn" aria-label="Settings" title="Settings" onClick={onOpenSettings}>
        <IconSettings />
      </button>

      {/* Security state as text+icon, never animation-only (Section 6) */}
      <span className="sv-secure-badge" title="Vault is unlocked and encrypted">
        <span className="sv-secure-badge__dot" aria-hidden="true" />
        <span aria-hidden="true">
          <IconShield width={12} height={12} />
        </span>
        Encrypted
      </span>
    </header>
  );
});
