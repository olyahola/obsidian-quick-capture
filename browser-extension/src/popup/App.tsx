import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { getSettings, ExtSettings, getTheme } from "../lib/storage";
import SaveForm from "./components/SaveForm";
import SettingsView from "./components/Settings";
import Status from "./components/Status";

const GEM = (
  <svg width="15" height="15" viewBox="0 0 100 100">
    <polygon points="50,4 88,30 50,46" fill="#8b5cf6"/>
    <polygon points="88,30 74,94 50,46" fill="#7c3aed"/>
    <polygon points="74,94 26,94 50,46" fill="#6d28d9"/>
    <polygon points="26,94 12,30 50,46" fill="#7c3aed"/>
    <polygon points="12,30 50,4 50,46" fill="#a78bfa"/>
  </svg>
);

export default function App() {
  const [view, setView] = useState<"save" | "settings">("save");
  const [settings, setSettings] = useState<ExtSettings | null>(null);
  const [health, setHealth] = useState<"unknown" | "ok" | "fail">("unknown");
  const [healthError, setHealthError] = useState("");
  const [theme, setTheme] = useState<"dark" | "light">("light");

  async function refresh() {
    const s = await getSettings();
    setSettings(s);
    try {
      await api.health(s);
      setHealth("ok");
      setHealthError("");
      chrome.runtime.sendMessage({ type: "FLUSH_QUEUE" }).catch(() => {});
    } catch (e: any) {
      setHealth("fail");
      setHealthError(e?.message || String(e));
    }
  }

  useEffect(() => { getTheme().then(setTheme); refresh(); }, []);

  return (
    <div className={"qc-popup" + (theme === "dark" ? " dark" : "")}>
      <div className="qc-head">
        {GEM}
        <h2>Quick Capture</h2>
        <Status health={health} />
        <button
          className="qc-btn qc-btn-ghost"
          onClick={() => setView(view === "save" ? "settings" : "save")}
        >
          {view === "save" ? "Settings" : "Back"}
        </button>
      </div>

      <div className="qc-body">
        {view === "settings" ? (
          <SettingsView settings={settings} onSaved={refresh} />
        ) : (
          <>
            {health === "fail" && (
              <div className="qc-msg qc-msg-err">
                Cannot reach Obsidian API: {healthError}. Make sure Obsidian is open and the plugin is enabled.
              </div>
            )}
            {settings && <SaveForm settings={settings} />}
          </>
        )}
      </div>
    </div>
  );
}
