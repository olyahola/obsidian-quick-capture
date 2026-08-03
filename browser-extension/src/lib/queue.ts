import { SaveRequest } from "../../../shared/src/types";
import { api, ApiError } from "./api";
import { getSettings } from "./storage";

export interface QueuedItem { id: string; req: SaveRequest; ts: number; }

export async function getQueue(): Promise<QueuedItem[]> {
  const r = await chrome.storage.local.get("qcQueue");
  return r.qcQueue || [];
}

async function setQueue(q: QueuedItem[]): Promise<void> {
  await chrome.storage.local.set({ qcQueue: q });
}

export async function enqueue(req: SaveRequest): Promise<void> {
  const q = await getQueue();
  q.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, req, ts: Date.now() });
  await setQueue(q);
}

export async function flushQueue(): Promise<{ flushed: number; pending: number; offline: boolean }> {
  const settings = await getSettings();
  const q = await getQueue();
  if (!settings.token || !q.length) {
    return { flushed: 0, pending: q.length, offline: !settings.token };
  }

  let flushed = 0;
  let offline = false;
  const remaining: QueuedItem[] = [];

  for (const item of q) {
    try {
      const resp = await api.save(settings, item.req);
      if (resp.success || resp.error === "duplicate") flushed++;
      else remaining.push(item);
    } catch (e) {
      remaining.push(item);
      if (e instanceof ApiError && e.kind === "network") { offline = true; break; }
    }
  }

  await setQueue(remaining);
  return { flushed, pending: remaining.length, offline };
}
