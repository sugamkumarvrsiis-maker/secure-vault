import type { CredentialCategory, CredentialEntry } from "../crypto/types";

/**
 * In-memory search over decrypted entries (plaintext exists only while
 * unlocked; encrypted-at-rest persistence is separate — see docs/SECURITY.md).
 *
 * Requirement: responsive with 10,000 records. A linear scan over 10k
 * pre-lowercased strings is ~1–3 ms; combined with input debounce and
 * virtualized rendering, search stays far inside the frame budget.
 * Latency is measured (Section 5) with performance.now().
 */

export type CategoryFilter = CredentialCategory | "all" | "favorites";

export interface SearchQuery {
  text: string;
  category?: CategoryFilter;
}

interface IndexedEntry {
  entry: CredentialEntry;
  titleLc: string;
  usernameLc: string;
  urlLc: string;
  notesLc: string;
  tagsLc: string;
  folderLc: string;
  /** combined haystack for quick reject */
  haystack: string;
}

export class SearchIndex {
  private docs: IndexedEntry[] = [];

  setEntries(entries: CredentialEntry[]): void {
    this.docs = entries.map(indexEntry);
  }

  get size(): number {
    return this.docs.length;
  }

  search(query: SearchQuery): CredentialEntry[] {
    const text = query.text.trim().toLowerCase();
    const category = query.category ?? "all";

    // Fast paths
    if (text === "" && category === "all") {
      return this.docs.map((d) => d.entry);
    }

    const terms = text === "" ? [] : text.split(/\s+/);
    const results: { doc: IndexedEntry; score: number }[] = [];

    for (const doc of this.docs) {
      if (!matchesCategory(doc.entry, category)) continue;
      if (terms.length === 0) {
        results.push({ doc, score: baseScore(doc.entry) });
        continue;
      }
      // Every term must match somewhere (AND semantics).
      let score = 0;
      let ok = true;
      for (const term of terms) {
        if (!doc.haystack.includes(term)) {
          ok = false;
          break;
        }
        score += scoreTerm(doc, term);
      }
      if (!ok) continue;
      results.push({ doc, score: score + baseScore(doc.entry) });
    }

    // Rank: score desc, then favorites, then title.
    results.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.doc.entry.favorite !== b.doc.entry.favorite) return a.doc.entry.favorite ? -1 : 1;
      return a.doc.entry.title.localeCompare(b.doc.entry.title);
    });

    return results.map((r) => r.doc.entry);
  }
}

function indexEntry(entry: CredentialEntry): IndexedEntry {
  const titleLc = entry.title.toLowerCase();
  const usernameLc = entry.username.toLowerCase();
  const urlLc = entry.url.toLowerCase();
  const notesLc = entry.notes.toLowerCase();
  const tagsLc = entry.tags.join(" ").toLowerCase();
  const folderLc = (entry.folder ?? "").toLowerCase();
  const tmsLc = tmsHaystack(entry);
  return {
    entry,
    titleLc,
    usernameLc,
    urlLc,
    notesLc,
    tagsLc,
    folderLc,
    haystack: `${titleLc} ${usernameLc} ${urlLc} ${notesLc} ${tagsLc} ${folderLc} ${tmsLc}`,
  };
}

function matchesCategory(entry: CredentialEntry, category: CategoryFilter): boolean {
  if (category === "all") return true;
  if (category === "favorites") return entry.favorite;
  return entry.category === category;
}

function baseScore(entry: CredentialEntry): number {
  return entry.favorite ? 2 : 0;
}

function scoreTerm(doc: IndexedEntry, term: string): number {
  let s = 0;
  if (doc.titleLc === term) s += 100;
  else if (doc.titleLc.startsWith(term)) s += 50;
  else if (doc.titleLc.includes(term)) s += 25;
  if (doc.usernameLc.includes(term)) s += 8;
  if (doc.urlLc.includes(term)) s += 6;
  if (doc.tagsLc.includes(term)) s += 5;
  if (doc.notesLc.includes(term)) s += 2;
  return s;
}

/** TMS/ATMS non-secret fields folded into search; secrets are NOT indexed. */
function tmsHaystack(entry: CredentialEntry): string {
  const a = entry.tms ?? entry.atms;
  if (!a) return "";
  return [
    a.plazaName, a.projectCode, a.status, a.ultraViewerId, a.anyDeskId, a.rustDeskId,
    a.routerFirewallIp, a.routerUsername, a.nvrIp, a.nvrUsername, a.antivirus, a.remarks,
  ].join(" ").toLowerCase();
}
