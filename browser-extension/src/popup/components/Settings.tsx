import { useState } from "react";
import { ExtSettings, saveSettings } from "../../lib/storage";

const EMPTY: ExtSettings = { token: "", port: 27124, defaultFolder: "Inbox", quickIncludeContent: false };

export default function SettingsView({ settings, onSaved }: { settings: ExtSettings | null; onSaved: () => void }) {
  const [form, setForm] = useState<ExtSettings>(settings || EMPTY);
  const [saved, setSaved] = useState(false);

  async function save() {
    await saveSettings(form);
    setSaved(true);
    onSaved();
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div>
      <div className="qc-row">
        <label className="qc-label">API Token</label>
        <input className="qc-input" value={form.token}
          onChange={e => setForm({ ...form, token: e.target.value.trim() })}
          placeholder="Paste token from Obsidian plugin settings" />
      </div>

      <div className="qc-row">
        <label className="qc-label">Port</label>
        <input className="qc-input" type="number" value={form.port}
          onChange={e => setForm({ ...form, port: parseInt(e.target.value, 10) || 27124 })} />
      </div>

      <div className="qc-row">
        <label className="qc-label">Default folder</label>
        <input className="qc-input" value={form.defaultFolder}
          onChange={e => setForm({ ...form, defaultFolder: e.target.value })} />
      </div>

      <div className="qc-checks" style={{ gridTemplateColumns: "1fr" }}>
        <label>
          <input type="checkbox" checked={form.quickIncludeContent}
            onChange={e => setForm({ ...form, quickIncludeContent: e.target.checked })} />
          Include full page content on quick save
        </label>
      </div>

      <button className="qc-btn qc-btn-primary qc-btn-full" onClick={save}>
        {saved ? "Saved" : "Save"}
      </button>
    </div>
  );
}
