import { api, ApiError } from "./lib/api";
import { getSettings } from "./lib/storage";
import { enqueue, flushQueue } from "./lib/queue";
import { CapturePayload, SaveRequest } from "../../shared/src/types";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "save-page", title: "Save page to Obsidian", contexts: ["page"] });
  chrome.contextMenus.create({ id: "save-selection", title: "Save selection to Obsidian", contexts: ["selection"] });
  chrome.contextMenus.create({ id: "save-link", title: "Save link to Obsidian", contexts: ["link"] });
  chrome.contextMenus.create({ id: "save-image", title: "Save image to Obsidian", contexts: ["image"] });
  chrome.contextMenus.create({ id: "clip", title: "Clip element on page…", contexts: ["page"] });
  chrome.contextMenus.create({ id: "qc-sep", type: "separator", contexts: ["page", "selection", "link", "image"] });
  chrome.contextMenus.create({ id: "choose", title: "Save to Obsidian… (choose folder/note)", contexts: ["page", "selection", "link", "image"] });
  chrome.alarms.create("qc-flush", { periodInMinutes: 1 });
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create("qc-flush", { periodInMinutes: 1 });
  flushQueue();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== "qc-flush") return;
  const res = await flushQueue();
  if (res.flushed > 0) toastActiveTab(`Synced ${res.flushed} queued note(s) to Obsidian`, "ok");
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  const tabId = tab.id;

  try {
    if (info.menuItemId === "clip") {
      await chrome.scripting.executeScript({ target: { tabId }, files: ["content-ui.js"] }).catch(() => {});
      await chrome.tabs.sendMessage(tabId, { type: "START_PICK" });
      return;
    }

    const payload = await extractFromTab(tabId, info);

    if (info.menuItemId === "choose") {
      await openChooser(tabId, payload);
      return;
    }

    await quickSave(tabId, payload);
  } catch (e: any) {
    toast(tabId, "Quick Capture error: " + (e?.message || String(e)), "err");
  }
});

chrome.commands.onCommand.addListener(async (cmd) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    const payload = await extractFromTab(tab.id, { menuItemId: "save-page" });
    if (cmd === "quick-save") await quickSave(tab.id, payload);
    else if (cmd === "save-choose") await openChooser(tab.id, payload);
  } catch (e: any) {
    toast(tab.id, "Quick Capture error: " + (e?.message || String(e)), "err");
  }
});

chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  if (msg?.type === "EXTRACT_FOR_POPUP") {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) { sendResponse({ success: false, error: "No active tab" }); return; }
      try {
        const payload = await extractFromTab(tab.id, {});
        sendResponse({ success: true, payload });
      } catch (e: any) {
        sendResponse({ success: false, error: e?.message || String(e) });
      }
    })();
    return true;
  }
  if (msg?.type === "FLUSH_QUEUE") {
    flushQueue().then(sendResponse);
    return true;
  }
  return false;
});

function effectiveMenuId(info: any): string {
  const id = info?.menuItemId;
  if (id && id !== "choose") return String(id);
  if (info?.selectionText) return "save-selection";
  if (info?.srcUrl) return "save-image";
  if (info?.linkUrl) return "save-link";
  return "save-page";
}

async function extractFromTab(tabId: number, info: any): Promise<CapturePayload> {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] }).catch(() => {});
  return await chrome.tabs.sendMessage(tabId, {
    type: "EXTRACT",
    menuId: effectiveMenuId(info),
    linkUrl: info?.linkUrl || "",
    srcUrl: info?.srcUrl || "",
    linkText: info?.linkText || "",
    selectionText: info?.selectionText || ""
  });
}

async function openChooser(tabId: number, payload: CapturePayload) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content-ui.js"] }).catch(() => {});
  await chrome.tabs.sendMessage(tabId, { type: "SHOW_MODAL", payload });
}

async function quickSave(tabId: number, payload: CapturePayload) {
  const settings = await getSettings();
  if (!settings.token) throw new Error("No API token. Open extension settings.");
  const req: SaveRequest = { mode: "create", folder: settings.defaultFolder, payload };
  try {
    const resp = await api.save(settings, req);
    if (!resp.success && resp.error === "duplicate") {
      const existing = (resp as any);
      toast(tabId, `Duplicate: ${existing.title} — use chooser to append`, "info");
      return;
    }
    toast(tabId, "Saved to Obsidian", "ok");
  } catch (e) {
    if (e instanceof ApiError && e.kind === "network") {
      await enqueue(req);
      toast(tabId, "Obsidian offline — saved to queue, will sync automatically", "info");
    } else {
      throw e;
    }
  }
}

async function toastActiveTab(text: string, kind: "ok" | "err" | "info") {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) toast(tab.id, text, kind);
}

function toast(tabId: number, text: string, kind: "ok" | "err" | "info") {
  chrome.tabs.sendMessage(tabId, { type: "SHOW_TOAST", text, kind })
    .catch(() => chrome.notifications.create({ type: "basic", iconUrl: "icons/icon128.png", title: "Quick Capture", message: text }));
}
