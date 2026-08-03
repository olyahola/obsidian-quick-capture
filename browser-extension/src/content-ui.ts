import { api } from "./lib/api";
import { getSettings, getRecentFolders, addRecentFolder, getTheme, setTheme } from "./lib/storage";
import { sanitizeFilename } from "./lib/utils";
import { clipElement } from "./lib/extractor";
import { CapturePayload, SaveRequest } from "../../shared/src/types";

let root: HTMLDivElement | null = null;

const SUN_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
const MOON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`;
const CLOSE_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`;

function css(): string {
  return `
    * { box-sizing: border-box; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    @keyframes qcFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes qcPopIn { from { opacity: 0; transform: scale(.96) translateY(8px); } to { opacity: 1; transform: none; } }
    .qc-backdrop { animation: qcFadeIn .15s ease-out; position: fixed; inset: 0; background: rgba(0,0,0,.55); display: flex; align-items: center; justify-content: center; }
    .qc-box {
      --bg: #1e1e1e; --bg2: #262626; --bg3: #313131;
      --text: #dadada; --muted: #8f8f8f; --border: #3a3a3a;
      --accent: #7c3aed; --accent2: #8b5cf6; --danger: #e05252; --ok: #6fbf73;
      width: 460px; max-height: 80vh; display: flex; flex-direction: column;
      background: var(--bg); color: var(--text);
      border: 1px solid var(--border); border-radius: 10px;
      box-shadow: 0 10px 40px rgba(0,0,0,.55);
      font-size: 13px; overflow: hidden; animation: qcPopIn .15s ease-out;
    }
    .qc-box.light {
      --bg: #ffffff; --bg2: #f5f5f5; --bg3: #ebebeb;
      --text: #1f1f1f; --muted: #777777; --border: #e2e2e2;
      box-shadow: 0 10px 40px rgba(0,0,0,.18);
    }
    .qc-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; background: var(--bg2); border-bottom: 1px solid var(--border); }
    .qc-logo { width: 15px; height: 15px; flex: none; }
    .qc-head h2 { flex: 1; font-size: 13px; font-weight: 600; }
    .qc-iconbtn { background: none; border: 0; color: var(--muted); cursor: pointer; padding: 5px 7px; border-radius: 6px; display: inline-flex; align-items: center; }
    .qc-iconbtn:hover { background: var(--bg3); color: var(--text); }
    .qc-body { padding: 14px; overflow-y: auto; flex: 1; }
    .qc-tabs { display: flex; border-bottom: 1px solid var(--border); margin-bottom: 12px; }
    .qc-tab { flex: 1; background: none; border: 0; border-bottom: 2px solid transparent; color: var(--muted); padding: 8px 0; cursor: pointer; font-size: 12.5px; font-weight: 500; }
    .qc-tab:hover { color: var(--text); }
    .qc-tab.active { color: var(--text); border-bottom-color: var(--accent); }
    .qc-row { margin-bottom: 10px; }
    .qc-label { display: block; font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); margin-bottom: 5px; }
    .qc-input, .qc-select { width: 100%; background: var(--bg2); color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 7px 10px; font-size: 13px; }
    .qc-input:focus, .qc-select:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 2px rgba(124,58,237,.25); }
    .qc-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
    .qc-chip { background: var(--bg3); border: 1px solid var(--border); color: var(--muted); border-radius: 12px; padding: 3px 10px; font-size: 11px; cursor: pointer; }
    .qc-chip:hover { color: var(--text); border-color: var(--accent); }
    .qc-list { max-height: 180px; overflow-y: auto; border: 1px solid var(--border); border-radius: 6px; background: var(--bg2); }
    .qc-item { padding: 7px 10px; cursor: pointer; font-size: 12.5px; border-bottom: 1px solid var(--border); }
    .qc-item:last-child { border-bottom: 0; }
    .qc-item:hover { background: var(--bg3); }
    .qc-item.selected { background: var(--accent); color: #fff; }
    .qc-checks { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 12px; margin: 12px 0 4px; font-size: 12.5px; }
    .qc-checks label { display: flex; align-items: center; gap: 7px; cursor: pointer; }
    .qc-checks input { accent-color: var(--accent); }
    .qc-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--border); background: var(--bg2); }
    .qc-btn { border: 0; border-radius: 6px; padding: 7px 16px; font-size: 13px; font-weight: 500; cursor: pointer; }
    .qc-btn-ghost { background: var(--bg3); color: var(--text); }
    .qc-btn-ghost:hover { background: var(--border); }
    .qc-btn-primary { background: var(--accent); color: #fff; }
    .qc-btn-primary:hover { background: var(--accent2); }
    .qc-btn-primary:disabled { opacity: .5; cursor: not-allowed; }
    .qc-msg { margin-top: 10px; padding: 8px 10px; border-radius: 6px; font-size: 12px; }
    .qc-msg-err { background: rgba(224,82,82,.12); color: var(--danger); border: 1px solid rgba(224,82,82,.4); }
    .qc-msg-ok { background: rgba(76,175,80,.12); color: var(--ok); border: 1px solid rgba(76,175,80,.4); }
    .qc-empty { padding: 14px; text-align: center; color: var(--muted); font-size: 12px; }
    .qc-toast { background: var(--bg); border: 1px solid var(--accent); color: var(--text); padding: 10px 14px; border-radius: 8px; font-size: 13px; box-shadow: 0 6px 20px rgba(0,0,0,.2); max-width: 320px; opacity: 0; transform: translateY(-6px); transition: all .2s ease; font-family: 'Inter', -apple-system, sans-serif; }
    .qc-toast.err { border-color: var(--danger); }
    .qc-toast.info { border-color: var(--accent2); }
    .qc-hint { margin-top: 10px; font-size: 10.5px; color: var(--muted); text-align: center; }
  `;
}

interface ModalState {
  mode: "create" | "append";
  folders: string[];
  files: string[];
  recent: string[];
  folder: string;
  filename: string;
  targetFile: string;
  filter: string;
  opts: { url: boolean; title: boolean; selection: boolean; markdown: boolean; content: boolean };
  payload: CapturePayload;
  settings: any;
  busy: boolean;
  msg: { kind: "ok" | "err"; text: string } | null;
}

export async function showModal(payload: CapturePayload): Promise<void> {
  const settings = await getSettings();
  if (!settings.token) {
    alert("Obsidian Quick Capture: введите API Token в настройках расширения.");
    return;
  }

  const state: ModalState = {
    mode: "create",
    folders: [], files: [], recent: [],
    folder: settings.defaultFolder,
    filename: sanitizeFilename(payload.title || "capture"),
    targetFile: "",
    filter: "",
    opts: {
      url: true, title: true,
      selection: !!payload.selectedText,
      markdown: payload.type === "page",
      content: false
    },
    payload, settings, busy: false, msg: null
  };

  if (root) root.remove();
  root = document.createElement("div");
  root.style.cssText = "position:fixed;inset:0;z-index:2147483647;";
  document.documentElement.appendChild(root);
  const shadow = root.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = css();
  shadow.appendChild(style);

  const wrap = document.createElement("div");
  wrap.className = "qc-backdrop";
  wrap.addEventListener("click", e => { if (e.target === wrap) close(); });
  shadow.appendChild(wrap);

  const box = document.createElement("div");
  box.className = "qc-box";
  wrap.appendChild(box);

  // Theme
  let theme = await getTheme();
  const applyTheme = () => box.classList.toggle("light", theme === "light");
  applyTheme();

  // Head
  const head = document.createElement("div");
  head.className = "qc-head";
  head.innerHTML = `
    <svg class="qc-logo" viewBox="0 0 100 100"><polygon points="50,4 88,30 50,46" fill="#8b5cf6"/><polygon points="88,30 74,94 50,46" fill="#7c3aed"/><polygon points="74,94 26,94 50,46" fill="#6d28d9"/><polygon points="26,94 12,30 50,46" fill="#7c3aed"/><polygon points="12,30 50,4 50,46" fill="#a78bfa"/></svg>
    <h2>Quick Capture</h2>
    <button class="qc-iconbtn" data-act="theme" title="Toggle theme">${theme === "dark" ? SUN_SVG : MOON_SVG}</button>
    <button class="qc-iconbtn" data-act="close" title="Close (Esc)">${CLOSE_SVG}</button>
  `;
  box.appendChild(head);
  head.querySelector('[data-act="close"]')!.addEventListener("click", close);
  head.querySelector('[data-act="theme"]')!.addEventListener("click", async (e) => {
    theme = theme === "dark" ? "light" : "dark";
    await setTheme(theme);
    applyTheme();
    (e.target as HTMLElement).innerHTML = theme === "dark" ? SUN_SVG : MOON_SVG;
  });

  const body = document.createElement("div");
  body.className = "qc-body";
  box.appendChild(body);

  const foot = document.createElement("div");
  foot.className = "qc-foot";
  foot.innerHTML = `
    <button class="qc-btn qc-btn-ghost" data-act="cancel">Cancel</button>
    <button class="qc-btn qc-btn-primary" data-act="save">Save</button>
  `;
  box.appendChild(foot);
  foot.querySelector('[data-act="cancel"]')!.addEventListener("click", close);
  foot.querySelector('[data-act="save"]')!.addEventListener("click", doSave);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") doSave();
  };
  window.addEventListener("keydown", onKey);

  function close() {
    window.removeEventListener("keydown", onKey);
    root?.remove();
    root = null;
  }

  function render() {
    body.innerHTML = "";

    const tabs = document.createElement("div");
    tabs.className = "qc-tabs";
    tabs.innerHTML = `
      <button class="qc-tab ${state.mode === "create" ? "active" : ""}" data-m="create">New note</button>
      <button class="qc-tab ${state.mode === "append" ? "active" : ""}" data-m="append">Append to note</button>
    `;
    tabs.querySelectorAll(".qc-tab").forEach(t => {
      t.addEventListener("click", () => { state.mode = (t as HTMLElement).dataset.m as any; render(); });
    });
    body.appendChild(tabs);

    if (state.mode === "create") {
      if (state.recent.length) {
        const chips = document.createElement("div");
        chips.className = "qc-chips";
        state.recent.forEach(rf => {
          const c = document.createElement("button");
          c.className = "qc-chip";
          c.textContent = rf;
          c.addEventListener("click", () => { state.folder = rf; render(); });
          chips.appendChild(c);
        });
        body.appendChild(chips);
      }
      body.appendChild(row("Folder", select(state.folders, state.folder, v => { state.folder = v; })));
      body.appendChild(row("File name", input(state.filename, v => { state.filename = v; })));
    } else {
      body.appendChild(row("Search", input(state.filter, v => { state.filter = v; render(); }, "Type to filter notes…", true)));
      const filtered = state.files.filter(f =>
        !state.filter || f.toLowerCase().includes(state.filter.toLowerCase())
      ).slice(0, 100);
      body.appendChild(list(filtered, state.targetFile, v => { state.targetFile = v; }));
    }

    const checks = document.createElement("div");
    checks.className = "qc-checks";
    checks.innerHTML = `
      <label><input type="checkbox" data-k="title" ${state.opts.title ? "checked" : ""}/> Title</label>
      <label><input type="checkbox" data-k="url" ${state.opts.url ? "checked" : ""}/> URL</label>
      <label><input type="checkbox" data-k="selection" ${state.opts.selection ? "checked" : ""}/> Selection${payload.selectedText ? ` (${payload.selectedText.length})` : ""}</label>
      <label><input type="checkbox" data-k="markdown" ${state.opts.markdown ? "checked" : ""}/> Markdown</label>
    `;
    checks.querySelectorAll("input[type=checkbox]").forEach(el => {
      el.addEventListener("change", () => {
        const k = (el as HTMLInputElement).dataset.k as keyof typeof state.opts;
        state.opts[k] = (el as HTMLInputElement).checked;
      });
    });
    body.appendChild(checks);

    if (state.msg) {
      const m = document.createElement("div");
      m.className = `qc-msg qc-msg-${state.msg.kind}`;
      m.textContent = state.msg.text;
      body.appendChild(m);
    }

    const hint = document.createElement("div");
    hint.className = "qc-hint";
    hint.textContent = "Esc — close · Ctrl/Cmd + Enter — save";
    body.appendChild(hint);
  }

  function row(label: string, el: HTMLElement): HTMLElement {
    const r = document.createElement("div");
    r.className = "qc-row";
    r.innerHTML = `<label class="qc-label">${label}</label>`;
    r.appendChild(el);
    return r;
  }

  function input(val: string, onChange: (v: string) => void, placeholder = "", noRender = false): HTMLInputElement {
    const i = document.createElement("input");
    i.className = "qc-input";
    i.value = val;
    i.placeholder = placeholder;
    i.addEventListener("input", () => { onChange(i.value); if (!noRender) render(); });
    return i;
  }

  function select(items: string[], val: string, onChange: (v: string) => void): HTMLSelectElement {
    const s = document.createElement("select");
    s.className = "qc-select";
    items.forEach(it => {
      const o = document.createElement("option");
      o.value = it; o.textContent = it || "/";
      if (it === val) o.selected = true;
      s.appendChild(o);
    });
    s.addEventListener("change", () => onChange(s.value));
    return s;
  }

  function list(items: string[], val: string, onChange: (v: string) => void): HTMLElement {
    const c = document.createElement("div");
    c.className = "qc-list";
    if (!items.length) { c.innerHTML = `<div class="qc-empty">No notes found</div>`; return c; }
    items.forEach(it => {
      const d = document.createElement("div");
      d.className = "qc-item" + (it === val ? " selected" : "");
      d.textContent = it;
      d.addEventListener("click", () => { onChange(it); render(); });
      c.appendChild(d);
    });
    return c;
  }

  async function doSave() {
    if (state.busy) return;
    state.busy = true; state.msg = null; render();
    try {
      const req: SaveRequest = {
        mode: state.mode,
        folder: state.mode === "create" ? state.folder : "",
        filename: state.mode === "create" ? state.filename : state.targetFile,
        payload: {
          ...payload,
          options: {
            includeUrl: state.opts.url,
            includeTitle: state.opts.title,
            includeSelection: state.opts.selection,
            includeMarkdown: state.opts.markdown,
            includeContent: state.opts.content,
            includeImages: false
          }
        }
      };
      await api.save(state.settings, req);
      if (state.mode === "create") await addRecentFolder(state.folder);
      state.msg = { kind: "ok", text: "Saved to Obsidian" };
      render();
      setTimeout(close, 600);
    } catch (e: any) {
      state.msg = { kind: "err", text: e?.message || String(e) };
      state.busy = false;
      render();
    }
  }

  try {
    const [f, fl, rec] = await Promise.all([api.folders(settings), api.files(settings), getRecentFolders()]);
    state.folders = [settings.defaultFolder, ...f.items.filter(x => x !== settings.defaultFolder)];
    state.files = fl.items;
    state.recent = rec;
  } catch (e: any) {
    state.msg = { kind: "err", text: "Cannot reach Obsidian: " + (e?.message || String(e)) };
  }
  render();
}

export function showToast(text: string, kind: "ok" | "err" | "info" = "ok"): void {
  let host = document.getElementById("qc-toast-host");
  if (!host) {
    host = document.createElement("div");
    host.id = "qc-toast-host";
    (host as HTMLElement).style.cssText = "position:fixed;top:16px;right:16px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;";
    document.documentElement.appendChild(host);
  }
  const t = document.createElement("div");
  t.className = "qc-toast" + (kind !== "ok" ? " " + kind : "");
  t.textContent = text;
  host.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = "1"; t.style.transform = "none"; });
  setTimeout(() => {
    t.style.opacity = "0"; t.style.transform = "translateY(-6px)";
    setTimeout(() => t.remove(), 250);
  }, 3000);
}

function buildClipPayload(el: HTMLElement): CapturePayload {
  const { markdown, title } = clipElement(el);
  return {
    type: "page",
    title: title || document.title,
    url: location.href,
    selectedText: "",
    content: "",
    markdown,
    imageUrl: "",
    options: { includeUrl: true, includeTitle: true, includeContent: false, includeSelection: false, includeMarkdown: true, includeImages: false }
  };
}

export function startPicker(): void {
  let hovered: HTMLElement | null = null;
  const setOutline = (el: HTMLElement | null, on: boolean) => { if (el) el.style.outline = on ? "2px solid #7c3aed" : ""; };
  const onMove = (e: MouseEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    if (el !== hovered) { setOutline(hovered, false); hovered = el; setOutline(hovered, true); }
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { cleanup(); showToast("Clip mode cancelled", "info"); } };
  const onClick = (e: MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const el = hovered;
    cleanup();
    if (el) { setOutline(el, false); showModal(buildClipPayload(el)); }
  };
  function cleanup() {
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey, true);
    setOutline(hovered, false);
  }
  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
  showToast("Clip mode: click an element to capture, Esc to cancel", "info");
}

const w = window as any;
if (!w.__qcUIInjected) {
  w.__qcUIInjected = true;
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "SHOW_MODAL" && msg.payload) {
      showModal(msg.payload).catch(e => console.error("QC modal error:", e));
    }
    if (msg?.type === "SHOW_TOAST") showToast(msg.text, msg.kind || "ok");
    if (msg?.type === "START_PICK") startPicker();
  });
}

export {};
