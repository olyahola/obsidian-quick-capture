import { ExtSettings } from "./storage";
import { SaveRequest, SaveResponse, ListResponse, HealthResponse } from "../../../shared/src/types";

export class ApiError extends Error {
  kind: "network" | "http";
  status?: number;
  constructor(kind: "network" | "http", message: string, status?: number) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 3000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

async function request<T>(settings: ExtSettings, path: string, init?: RequestInit, retries = 1): Promise<T> {
  const url = `http://127.0.0.1:${settings.port}${path}`;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${settings.token}`,
    ...(init?.headers || {})
  };

  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetchWithTimeout(url, { ...init, headers });
      if (!res.ok) {
        let msg = `HTTP ${res.status}`;
        try { const j = await res.json(); if (j?.error) msg = j.error; } catch { /* ignore */ }
        throw new ApiError("http", msg, res.status);
      }
      return await res.json() as T;
    } catch (e) {
      const isNetwork = !(e instanceof ApiError);
      if (isNetwork && attempt < retries) {
        await new Promise(r => setTimeout(r, 1500));
        continue;
      }
      if (isNetwork) throw new ApiError("network", "Obsidian is not reachable (is it open?)");
      throw e;
    }
  }
}

export const api = {
  health: (s: ExtSettings) => request<HealthResponse>(s, "/health", undefined, 0),
  folders: (s: ExtSettings) => request<ListResponse>(s, "/folders"),
  files: (s: ExtSettings) => request<ListResponse>(s, "/files"),
  save: (s: ExtSettings, body: SaveRequest) =>
    request<SaveResponse>(s, "/save", { method: "POST", body: JSON.stringify(body) })
};
