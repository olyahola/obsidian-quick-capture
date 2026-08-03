import { Plugin } from "obsidian";
import { DEFAULT_SETTINGS, QuickCaptureSettings, QuickCaptureSettingTab, generateToken } from "./settings";
import { startServer, stopServer } from "./server";

export default class QuickCapturePlugin extends Plugin {
  settings: QuickCaptureSettings = DEFAULT_SETTINGS;

  async onload(): Promise<void> {
    await this.loadSettings();
    if (!this.settings.token) {
      this.settings.token = generateToken();
      await this.saveSettings();
    }
    this.addSettingTab(new QuickCaptureSettingTab(this.app, this));
    startServer(this);
  }

  onunload(): void {
    stopServer();
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
    if (!this.settings.templates) this.settings.templates = { ...DEFAULT_SETTINGS.templates };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}
