import type { CryptoRequest, CryptoResponse } from "./types";

/**
 * Main-thread client for the vault crypto worker.
 * Keeps all encryption/decryption + KDF off the UI thread (Section 5).
 */
export class CryptoClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<number, { resolve: (r: CryptoResponse) => void; reject: (e: Error) => void }>();

  constructor() {
    this.worker = new Worker(new URL("./vaultCrypto.worker.ts", import.meta.url), { type: "module" });
    this.worker.onmessage = (ev: MessageEvent<{ id: number; res: CryptoResponse }>) => {
      const { id, res } = ev.data;
      const p = this.pending.get(id);
      if (!p) return;
      this.pending.delete(id);
      if (res.ok) p.resolve(res);
      else p.reject(new Error(res.message));
    };
    this.worker.onerror = (ev) => {
      // Fail all outstanding requests; worker crashed.
      const err = new Error(ev.message || "crypto worker error");
      for (const p of this.pending.values()) p.reject(err);
      this.pending.clear();
    };
  }

  request(req: CryptoRequest): Promise<CryptoResponse> {
    const id = this.nextId++;
    return new Promise<CryptoResponse>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, req });
    });
  }

  dispose(): void {
    this.worker.terminate();
    this.pending.clear();
  }
}

let singleton: CryptoClient | null = null;
export function cryptoClient(): CryptoClient {
  if (!singleton) singleton = new CryptoClient();
  return singleton;
}
