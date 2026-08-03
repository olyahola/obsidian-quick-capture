export interface ExtSettings {
  token: string;
  port: number;
  defaultFolder: string;
  quickIncludeContent: boolean;
}

const DEFAULTS: ExtSettings = {
  token: "",
  port: 27124,
  defaultFolder: "Inbox",
  quickIncludeContent: false
};

export async function getSettings(): Promise<ExtSettings> {
  const r = await chrome.storage.local.get("settings");
  return { ...DEFAULTS, ...(r.settings || {}) };
}

export async function saveSettings(s: ExtSettings): Promise<void> {
  await chrome.storage.local.set({ settings: s });
}

export async function getRecentFolders(): Promise<string[]> {
  const r = await chrome.storage.local.get("qcRecentFolders");
  return r.qcRecentFolders || [];
}

export async function addRecentFolder(folder: string): Promise<void> {
  const recent = await getRecentFolders();
  const updated = [folder, ...recent.filter(f => f !== folder)].slice(0, 5);
  await chrome.storage.local.set({ qcRecentFolders: updated });
}

export async function getTheme(): Promise<"dark" | "light"> {
  const r = await chrome.storage.local.get("qcTheme");
  return r.qcTheme === "dark" ? "dark" : "light";
}

export async function setTheme(t: "dark" | "light"): Promise<void> {
  await chrome.storage.local.set({ qcTheme: t });
}
