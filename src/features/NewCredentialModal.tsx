import { memo, useState } from "react";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import type { CredentialCategory, CredentialEntry } from "../crypto/types";
import { useVaultStore } from "../state/vaultStore";

const CATEGORIES: CredentialCategory[] = ["login", "secure-note", "card", "identity", "api-key", "wifi"];

const CATEGORY_LABELS: Record<CredentialCategory, string> = {
  login: "Login",
  "secure-note": "Remote Connection",
  card: "Card",
  identity: "Identity",
  "api-key": "API Key",
  wifi: "Wi-Fi",
  "tms-site": "TMS Site",
  "atms-site": "ATMS Site",
};

/** Create-credential modal — 150ms. New item encrypted in worker (Sec. final). */
export const NewCredentialModal = memo(function NewCredentialModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const upsertEntry = useVaultStore((s) => s.upsertEntry);
  const [title, setTitle] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<CredentialCategory>("login");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    const now = Date.now();
    const entry: CredentialEntry = {
      id: crypto.randomUUID(),
      title: title.trim(),
      username: username.trim(),
      password,
      url: url.trim(),
      notes: "",
      tags: [],
      category,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await upsertEntry(entry); // encrypt + persist in worker, off UI thread
      setTitle("");
      setUsername("");
      setPassword("");
      setUrl("");
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="New credential">
      <form onSubmit={onSubmit}>
        <label className="sv-label" htmlFor="nc-title">Title</label>
        <input id="nc-title" className="sv-input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus required />

        <label className="sv-label" htmlFor="nc-category">Category</label>
        <select id="nc-category" className="sv-input" value={category} onChange={(e) => setCategory(e.target.value as CredentialCategory)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>

        <label className="sv-label" htmlFor="nc-username">Username</label>
        <input id="nc-username" className="sv-input" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />

        <label className="sv-label" htmlFor="nc-password">Password</label>
        <input id="nc-password" className="sv-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />

        <label className="sv-label" htmlFor="nc-url">Website</label>
        <input id="nc-url" className="sv-input" value={url} onChange={(e) => setUrl(e.target.value)} autoComplete="off" />

        <div className="sv-modal__actions">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={busy || !title.trim()}>
            {busy ? "Encrypting…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
});
