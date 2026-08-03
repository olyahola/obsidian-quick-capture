import { App, TFile, TFolder, requestUrl } from "obsidian";
import { SaveRequestSchema, SaveRequest, SaveResponse, ListResponse, HealthResponse } from "../../shared/src/types";
import type QuickCapturePlugin from "./main";

interface HttpResult { status: number; body: unknown; }
const ok = (body: unknown): HttpResult => ({ status: 200, body });

export async function handleRequest(plugin: QuickCapturePlugin, url: string, method: string, body: string): Promise<HttpResult> {
  const { app } = plugin;
  const path = url.split("?")[0];
  console.log("[QuickCapture]", method, path, body.length ? "body:" + body.length + "b" : "");

  if (path === "/health" && method === "GET") {
    return ok({ status: "ok", version: "1.3.0", vault: app.vault.getName() } as HealthResponse);
  }

  if (path === "/folders" && method === "GET") {
    return ok({ success: true, items: getAllFolders(app) } as ListResponse);
  }

  if (path === "/files" && method === "GET") {
    return ok({ success: true, items: app.vault.getMarkdownFiles().map(f => f.path).sort() } as ListResponse);
  }

  if (path === "/save" && method === "POST") {
    const parsed = SaveRequestSchema.safeParse(safeJson(body));
    if (!parsed.success) {
      console.error("[QuickCapture] parse error:", parsed.error.issues);
      return { status: 400, body: { success: false, error: parsed.error.message } };
    }
    const req = parsed.data;
    console.log("[QuickCapture] save:", req.mode, req.folder || "", req.filename || "");

    const templates = plugin.settings.templates || {};
    const md = await buildMarkdown(req, app, templates);

    if (req.mode === "append" && req.filename) {
      const file = app.vault.getFileByPath(req.filename);
      if (!file) return { status: 404, body: { success: false, error: "File not found: " + req.filename } };
      const existing = await app.vault.read(file);
      await app.vault.modify(file, existing + "\n\n" + md);
      console.log("[QuickCapture] appended to:", file.path);
      return ok({ success: true, path: file.path } as SaveResponse);
    }

    // Защита от дубликатов — возвращаем как отдельный статус, не ошибку
    if (req.mode === "create" && req.payload.url) {
      const existing = await findBySource(app, req.payload.url);
      if (existing) {
        console.log("[QuickCapture] duplicate detected:", existing.path);
        return ok({
          success: false,
          error: "duplicate",
          existing: existing.path,
          title: existing.basename
        } as any);
      }
    }

    const filename = req.filename || generateFilename(req.payload.title || "capture");
    const target = await createUniqueFile(app, req.folder, filename, md);
    console.log("[QuickCapture] created:", target);
    return ok({ success: true, path: target } as SaveResponse);
  }

  if (path === "/download-image" && method === "POST") {
    const b = safeJson(body) as { url: string; folder: string };
    try {
      const result = await downloadImage(app, b.url, b.folder);
      return ok({ success: true, path: result });
    } catch (e: any) {
      return { status: 500, body: { success: false, error: e?.message || String(e) } };
    }
  }

  return { status: 404, body: { success: false, error: "Not found" } };
}

function safeJson(s: string): unknown { try { return JSON.parse(s || "{}"); } catch { return {}; } }

function getAllFolders(app: App): string[] {
  const result: string[] = [];
  const walk = (folder: TFolder) => {
    for (const child of folder.children) {
      if (child instanceof TFolder) { result.push(child.path); walk(child); }
    }
  };
  walk(app.vault.getRoot());
  return result.sort();
}

function sanitize(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim().slice(0, 80) || "capture";
}

function generateFilename(title: string): string {
  const now = new Date();
  const date = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
  const slug = title.toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
  return `${date}-${slug}`;
}

async function ensureFolder(app: App, folder: string): Promise<void> {
  if (!folder) return;
  let cur = "";
  for (const part of folder.split("/")) {
    cur = cur ? `${cur}/${part}` : part;
    if (!app.vault.getAbstractFileByPath(cur)) await app.vault.createFolder(cur);
  }
}

async function createUniqueFile(app: App, folder: string, name: string, content: string): Promise<string> {
  await ensureFolder(app, folder);
  const base = sanitize(name);
  let path = folder ? `${folder}/${base}.md` : `${base}.md`;
  let i = 1;
  while (app.vault.getAbstractFileByPath(path)) {
    path = folder ? `${folder}/${base}-${i}.md` : `${base}-${i}.md`;
    i++;
  }
  await app.vault.create(path, content);
  return path;
}

async function findBySource(app: App, source: string): Promise<TFile | null> {
  const files = app.vault.getMarkdownFiles();
  for (const file of files) {
    const fm = app.metadataCache.getFileCache(file)?.frontmatter;
    if (fm && fm.source === source) return file;
  }
  return null;
}

async function downloadImage(app: App, url: string, folder: string): Promise<string> {
  await ensureFolder(app, folder);
  const filename = url.split("/").pop()?.split("?")[0] || "image.png";
  const path = folder ? `${folder}/${filename}` : filename;
  const response = await requestUrl({ url, method: "GET" });
  await app.vault.createBinary(path, response.arrayBuffer);
  return path;
}

const pad = (n: number) => String(n).padStart(2, "0");
function timestamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getDomainTags(url: string): string[] {
  try {
    const domain = new URL(url).hostname.replace(/^www\./, "");
    const tags: string[] = [];
    if (domain.includes("instagram.com")) tags.push("instagram");
    if (domain.includes("youtube.com") || domain.includes("youtu.be")) tags.push("youtube");
    if (domain.includes("twitter.com") || domain.includes("x.com")) tags.push("twitter");
    if (domain.includes("github.com")) tags.push("github");
    if (domain.includes("reddit.com")) tags.push("reddit");
    if (domain.includes("medium.com")) tags.push("medium");
    return tags;
  } catch { return []; }
}

function buildFrontmatter(req: SaveRequest): string {
  const p = req.payload;
  const title = (p.title || "Untitled").replace(/"/g, "'");
  const lines: string[] = ["---", `title: "${title}"`];
  if (p.url) lines.push(`source: ${p.url}`);
  lines.push(`created: ${timestamp()}`, `type: ${p.type}`);
  const tags = getDomainTags(p.url || "");
  lines.push(`tags: [${tags.map(t => `"${t}"`).join(", ")}]`);
  lines.push("---", "");
  return lines.join("\n");
}

function renderTemplate(tpl: string, p: any): string {
  const now = new Date();
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const content = p.markdown || p.content || "";
  return tpl
    .replaceAll("{title}", p.title || "")
    .replaceAll("{url}", p.url || "")
    .replaceAll("{date}", date)
    .replaceAll("{time}", time)
    .replaceAll("{content}", content)
    .replaceAll("{selection}", p.selectedText || "")
    .replaceAll("{image}", p.imageUrl || "")
    .replaceAll("{type}", p.type);
}

async function buildMarkdown(req: SaveRequest, app: App, templates?: Record<string, string>): Promise<string> {
  const { type } = req.payload;
  const fm = buildFrontmatter(req);
  const tpl = templates?.[type];
  if (tpl && tpl.trim()) return fm + renderTemplate(tpl, req.payload);

  const body = (
    type === "link"   ? await buildLinkBody(req, app) :
    type === "image"  ? await buildImageBody(req, app) :
    type === "selection" ? await buildSelectionBody(req, app) :
    await buildPageBody(req, app)
  );
  return fm + body;
}

async function buildLinkBody(req: SaveRequest, app: App): Promise<string> {
  const { title, url } = req.payload;
  const displayTitle = title || url || "Untitled link";
  const L: string[] = [`# ${displayTitle}`, ""];
  if (url) L.push(`[${url}](${url})`, "");
  return L.join("\n");
}

async function buildImageBody(req: SaveRequest, app: App): Promise<string> {
  const { title, imageUrl, url } = req.payload;
  const displayTitle = title || "Image";
  const L: string[] = [`# ${displayTitle}`, ""];
  if (imageUrl && req.payload.options.includeImages) {
    try {
      const localPath = await downloadImage(app, imageUrl, "attachments");
      L.push(`![[${localPath}]]`, "");
    } catch {
      L.push(`![](${imageUrl})`, "");
    }
  } else if (imageUrl) {
    L.push(`![](${imageUrl})`, "");
  }
  if (url) L.push(`From: [${shortenUrl(url)}](${url})`, "");
  return L.join("\n");
}

async function buildSelectionBody(req: SaveRequest, app: App): Promise<string> {
  const p = req.payload;
  const o = p.options;
  const L: string[] = [];
  if (o.includeTitle && p.title) L.push(`# ${p.title}`, "");
  if (o.includeSelection && p.selectedText) {
    const quoted = p.selectedText.split("\n").map(l => `> ${l}`).join("\n");
    L.push(quoted, "");
  }
  return L.join("\n");
}

async function buildPageBody(req: SaveRequest, app: App): Promise<string> {
  const p = req.payload;
  const o = p.options;
  const L: string[] = [];
  if (o.includeTitle && p.title) L.push(`# ${p.title}`, "");
  if (o.includeSelection && p.selectedText) {
    const quoted = p.selectedText.split("\n").map(l => `> ${l}`).join("\n");
    L.push(quoted, "");
  }
  if (o.includeMarkdown && p.markdown) L.push(p.markdown.trim(), "");
  else if (o.includeContent && p.content) L.push(p.content.trim(), "");
  return L.join("\n");
}

function shortenUrl(url: string): string {
  try { return new URL(url).hostname + new URL(url).pathname.replace(/\/$/, ""); }
  catch { return url; }
}
