import { memo, useMemo } from "react";
import type { CredentialCategory } from "../crypto/types";
import { useUiStore } from "../state/uiStore";
import { useVaultStore } from "../state/vaultStore";
import type { CategoryFilter } from "../search/searchEngine";
import {
  IconCard,
  IconKey,
  IconLock,
  IconNote,
  IconShield,
  IconStar,
  IconUser,
  IconWifi,
  IconSettings,
} from "./icons/Icons";

const CATEGORIES: { id: CredentialCategory; label: string; icon: React.ReactNode }[] = [
  { id: "tms-site", label: "TMS Sites", icon: <IconCard width={15} height={15} /> },
  { id: "atms-site", label: "ATMS Sites", icon: <IconCard width={15} height={15} /> },
  { id: "login", label: "Logins", icon: <IconUser width={15} height={15} /> },
  { id: "secure-note", label: "Remote Connections", icon: <IconNote width={15} height={15} /> },
  { id: "card", label: "Cards", icon: <IconCard width={15} height={15} /> },
  { id: "identity", label: "Identities", icon: <IconUser width={15} height={15} /> },
  { id: "api-key", label: "API Keys", icon: <IconKey width={15} height={15} /> },
  { id: "wifi", label: "Wi-Fi", icon: <IconWifi width={15} height={15} /> },
];

/** Sidebar — 180ms transition handled by parent grid (Section 2). */
export const Sidebar = memo(function Sidebar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const entries = useVaultStore((s) => s.entries);
  const lock = useVaultStore((s) => s.lock);
  const categoryFilter = useUiStore((s) => s.categoryFilter);
  const setCategoryFilter = useUiStore((s) => s.setCategoryFilter);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: entries.length, favorites: 0 };
    for (const e of entries) {
      c[e.category] = (c[e.category] ?? 0) + 1;
      if (e.favorite) c.favorites += 1;
    }
    return c;
  }, [entries]);

  return (
    <aside className="sv-sidebar" aria-label="Vault navigation">
      <div className="sv-sidebar__inner">
        <nav aria-label="Filters">
          <NavItem
            icon={<IconShield width={15} height={15} />}
            label="All Items"
            count={counts.all}
            active={categoryFilter === "all"}
            onClick={() => setCategoryFilter("all")}
          />
          <NavItem
            icon={<IconStar width={15} height={15} />}
            label="Favorites"
            count={counts.favorites}
            active={categoryFilter === "favorites"}
            onClick={() => setCategoryFilter("favorites")}
          />

          <div className="sv-nav__label">Categories</div>
          {CATEGORIES.map((c) => (
            <NavItem
              key={c.id}
              icon={c.icon}
              label={c.label}
              count={counts[c.id] ?? 0}
              active={categoryFilter === c.id}
              onClick={() => setCategoryFilter(c.id as CategoryFilter)}
            />
          ))}
        </nav>

        <div style={{ marginTop: "auto", paddingTop: 12, borderTop: "1px solid var(--sv-separator)" }}>
          <NavItem icon={<IconSettings width={15} height={15} />} label="Settings" onClick={onOpenSettings} />
          <NavItem icon={<IconLock width={15} height={15} />} label="Lock Vault" onClick={() => void lock()} />
        </div>
      </div>
    </aside>
  );
});

const NavItem = memo(function NavItem({
  icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  count?: number;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="sv-nav__item"
      aria-current={active ? "true" : undefined}
      aria-pressed={active}
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
      {count !== undefined && <span className="sv-nav__count">{count}</span>}
    </button>
  );
});
