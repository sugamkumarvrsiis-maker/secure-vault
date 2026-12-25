import { useVirtualizer } from "@tanstack/react-virtual";
import { memo, useCallback, useEffect, useRef } from "react";
import type { CredentialCategory, CredentialEntry } from "../crypto/types";
import { perf, perfEnabled } from "../perf/PerformanceMonitor";
import {
  IconCard,
  IconGlobe,
  IconKey,
  IconNote,
  IconStar,
  IconUser,
  IconWifi,
} from "./icons/Icons";

const ROW_HEIGHT = 48; // compact; matches --sv-row-height
const OVERSCAN = 8;

interface Props {
  entries: CredentialEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** reset scroll when query/category changes */
  resetKey: string;
}

/**
 * Virtualized credential list (Section 3: TanStack Virtual).
 * Only visible rows render; rows are memoized; repositioning uses transform.
 * Large lists never cause layout animation. Scrolling instrumented (Sec. 5).
 */
export function CredentialList({ entries, selectedId, onSelect, resetKey }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollEndTimer = useRef<number | null>(null);

  const virtualizer = useVirtualizer({
    count: entries.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: OVERSCAN,
    getItemKey: (index) => entries[index]?.id ?? index,
  });

  // Reset scroll to top when filter/query changes.
  useEffect(() => {
    virtualizer.scrollToOffset(0);
  }, [resetKey, virtualizer]);

  // Reset scroll tracking on unmount.
  useEffect(() => {
    return () => {
      if (scrollEndTimer.current !== null) window.clearTimeout(scrollEndTimer.current);
      if (perfEnabled()) perf.scrollEnd();
    };
  }, []);

  const handleScroll = useCallback(() => {
    if (!perfEnabled()) return;
    perf.noteScrollEvent();
    perf.scrollStart();
    if (scrollEndTimer.current !== null) window.clearTimeout(scrollEndTimer.current);
    // Consider scrolling ended after 120ms idle (matches search animation timing).
    scrollEndTimer.current = window.setTimeout(() => perf.scrollEnd(), 120);
  }, []);

  const items = virtualizer.getVirtualItems();

  return (
    <div
      ref={scrollRef}
      className="sv-list-scroll sv-search-results"
      onScroll={handleScroll}
      role="listbox"
      aria-label="Credentials"
      tabIndex={0}
    >
      <div className="sv-list-inner" style={{ height: virtualizer.getTotalSize() }}>
        {items.map((virtualRow) => {
          const entry = entries[virtualRow.index];
          if (!entry) return null;
          return (
            <CredentialRow
              key={virtualRow.key}
              entry={entry}
              selected={selectedId === entry.id}
              onSelect={onSelect}
              style={{ transform: `translateY(${virtualRow.start}px)`, height: virtualRow.size }}
            />
          );
        })}
      </div>
    </div>
  );
}

interface RowProps {
  entry: CredentialEntry;
  selected: boolean;
  onSelect: (id: string) => void;
  style: React.CSSProperties;
}

/** Memoized row: re-renders only when its own props change (Section 3). */
const CredentialRow = memo(function CredentialRow({ entry, selected, onSelect, style }: RowProps) {
  return (
    <div className="sv-row" style={style} role="option" aria-selected={selected}>
      <button
        type="button"
        className="sv-row__btn"
        aria-selected={selected}
        onClick={() => onSelect(entry.id)}
      >
        <span className="sv-row__icon" aria-hidden="true">
          {categoryIcon(entry.category)}
        </span>
        <span className="sv-row__text">
          <span className="sv-row__title">{entry.title}</span>
          <span className="sv-row__subtitle">{entry.username || entry.url || "—"}</span>
        </span>
        {entry.favorite && (
          <span className="sv-row__favorite" aria-label="Favorite">
            <IconStar width={13} height={13} fill="currentColor" />
          </span>
        )}
      </button>
    </div>
  );
});

function categoryIcon(category: CredentialCategory) {
  switch (category) {
    case "login":
      return <IconUser width={15} height={15} />;
    case "secure-note":
      return <IconNote width={15} height={15} />;
    case "card":
      return <IconCard width={15} height={15} />;
    case "identity":
      return <IconUser width={15} height={15} />;
    case "api-key":
      return <IconKey width={15} height={15} />;
    case "wifi":
      return <IconWifi width={15} height={15} />;
    case "tms-site":
    case "atms-site":
      return <IconCard width={15} height={15} />;
    default:
      return <IconGlobe width={15} height={15} />;
  }
}
