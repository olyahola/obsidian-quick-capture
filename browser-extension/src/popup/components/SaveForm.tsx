import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { ExtSettings, addRecentFolder, getRecentFolders } from "../../lib/storage";
import { enqueue } from "../../lib/queue";
import { sanitizeFilename } from "../../lib/utils";
import { CapturePayload } from "../../../../shared/src/types";

interface Opts {
  includeUrl: boolean; includeTitle: boolean; includeContent: boolean;
  includeSelection: boolean; includeMarkdown: boolean; includeImages: boolean;
}

export default function SaveForm({ settings }: { settings: ExtSettings }) {
  const [folders, setFolders] = useState<string[]>([]);
  const [files, setFiles] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [payload, setPayload] = useState<CapturePayload | null>(null);

  const [mode, setMode] = useState<"create" | "append">("create");
  const [folder, setFolder] = useState(settings.defaultFolder);
  const [filename, setFilename] = useState("");
  const [targetFile, setTargetFile] = useState("");
  const [opts, setOpts] = useState<Opts>({
    includeUrl: true, includeTitle: true, includeContent: false,
    includeSelection: true, includeMarkdown: true, includeImages: false
  });

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [f, fl, rec] = await Promise.all([api.folders(settings), api.files(settings), getRecentFolders()]);
        setFolders(f.items);
        setFiles(fl.items);
        setRecent(rec);
      } catch { /* offline */ }

      try {
        const resp = await chrome.runtime.sendMessage({ type: "EXTRACT_FOR_POPUP" });
        if (resp?.success) {
          setPayload(resp.payload);
          const now = new Date();
          const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          setFilename(`${date}-${sanitizeFilename(resp.payload.title || "capture")}`);
          setOpts(o => ({ ...o, includeSelection: !!resp.payload.selectedText, includeMarkdown: resp.payload.type === "page" }));
        }
      } catch { /* no tab */ }
    })();
  }, [settings]);

  async function save() {
    if (!payload) return;
    setBusy(true);
    setMsg(null);
    try {
      const resp = await api.save(settings, {
        mode,
        folder: mode === "create" ? folder : "",
        filename: mode === "create" ? filename : targetFile,
        payload: { ...payload, options: opts }
      });

      if (!resp.success && resp.error === "duplicate") {
        const append = confirm(`A note with this source already exists:\n${(resp as any).data?.title}\n\nAppend to it instead?`);
        if (append) {
          await api.save(settings, {
            mode: "append",
            folder: "",
            filename: (resp as any).data?.existing || "",
            payload: { ...payload, options: opts }
          });
          setMsg({ kind: "ok", text: "Appended to existing note" });
          setTimeout(() => window.close(), 700);
        }
      } else {
        if (mode === "create") await addRecentFolder(folder);
        setMsg({ kind: "ok", text: "Saved to Obsidian" });
        setTimeout(() => window.close(), 700);
      }
    } catch (e: any) {
      if (e?.kind === "network") {
        await enqueue({
          mode,
          folder: mode === "create" ? folder : "",
          filename: mode === "create" ? filename : targetFile,
          payload: { ...payload, options: opts }
        });
        setMsg({ kind: "ok", text: "Offline — saved to queue, will sync automatically" });
      } else {
        setMsg({ kind: "err", text: e?.message || String(e) });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="qc-tabs">
        <button className={"qc-tab" + (mode === "create" ? " active" : "")} onClick={() => setMode("create")}>New note</button>
        <button className={"qc-tab" + (mode === "append" ? " active" : "")} onClick={() => setMode("append")}>Append to note</button>
      </div>

      {mode === "create" ? (
        <>
          {recent.length > 0 && (
            <div className="qc-chips">
              {recent.map(rf => (
                <button key={rf} className="qc-chip" onClick={() => setFolder(rf)}>{rf}</button>
              ))}
            </div>
          )}
          <div className="qc-row">
            <label className="qc-label">Folder</label>
            <input className="qc-input" list="qc-folders" value={folder} onChange={e => setFolder(e.target.value)} />
            <datalist id="qc-folders">
              {folders.map(f => <option key={f} value={f} />)}
            </datalist>
          </div>
          <div className="qc-row">
            <label className="qc-label">File name</label>
            <input className="qc-input" value={filename} onChange={e => setFilename(e.target.value)} />
          </div>
        </>
      ) : (
        <div className="qc-row">
          <label className="qc-label">Target note</label>
          <select className="qc-select" value={targetFile} onChange={e => setTargetFile(e.target.value)}>
            <option value="">Choose a note…</option>
            {files.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
      )}

      <div className="qc-checks">
        <label><input type="checkbox" checked={opts.includeTitle} onChange={e => setOpts({ ...opts, includeTitle: e.target.checked })} /> Title</label>
        <label><input type="checkbox" checked={opts.includeUrl} onChange={e => setOpts({ ...opts, includeUrl: e.target.checked })} /> URL</label>
        <label><input type="checkbox" checked={opts.includeSelection} onChange={e => setOpts({ ...opts, includeSelection: e.target.checked })} /> Selection{payload?.selectedText ? ` (${payload.selectedText.length})` : ""}</label>
        <label><input type="checkbox" checked={opts.includeMarkdown} onChange={e => setOpts({ ...opts, includeMarkdown: e.target.checked })} /> Markdown</label>
        <label><input type="checkbox" checked={opts.includeImages} onChange={e => setOpts({ ...opts, includeImages: e.target.checked })} /> Download images</label>
      </div>

      <button
        className="qc-btn qc-btn-primary qc-btn-full"
        disabled={busy || !payload || (mode === "append" && !targetFile)}
        onClick={save}
      >
        {busy ? "Saving…" : "Save to Obsidian"}
      </button>

      {msg && <div className={"qc-msg " + (msg.kind === "ok" ? "qc-msg-ok" : "qc-msg-err")}>{msg.text}</div>}
    </div>
  );
}
