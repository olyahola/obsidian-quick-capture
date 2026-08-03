import { App, PluginSettingTab, Setting } from "obsidian";
import type QuickCapturePlugin from "./main";

export interface QuickCaptureSettings {
  port: number;
  token: string;
  defaultFolder: string;
  templates: Record<string, string>;
}

export const DEFAULT_SETTINGS: QuickCaptureSettings = {
  port: 27124,
  token: "",
  defaultFolder: "Inbox",
  templates: { page: "", selection: "", link: "", image: "" }
};

export function generateToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
}

export class QuickCaptureSettingTab extends PluginSettingTab {
  plugin: QuickCapturePlugin;
  constructor(app: App, plugin: QuickCapturePlugin) { super(app, plugin); this.plugin = plugin; }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Port")
      .setDesc("Local API port on 127.0.0.1")
      .addText(t => t.setValue(String(this.plugin.settings.port)).onChange(async v => {
        const n = parseInt(v, 10);
        if (n > 1024 && n < 65536) { this.plugin.settings.port = n; await this.plugin.saveSettings(); }
      }));

    new Setting(containerEl)
      .setName("API Token")
      .setDesc("Copy this token into the browser extension settings")
      .addText(t => { t.setValue(this.plugin.settings.token); t.inputEl.setAttribute("readonly", "true"); });

    new Setting(containerEl)
      .setName("Regenerate token")
      .setDesc("Invalidates the old token in the extension")
      .addButton(b => b.setButtonText("Regenerate").onClick(async () => {
        this.plugin.settings.token = generateToken();
        await this.plugin.saveSettings();
        this.display();
      }));

    new Setting(containerEl)
      .setName("Template: page")
      .setDesc("Variables: {title} {url} {date} {time} {content} {selection} {image}. Empty = default layout")
      .addTextArea(t => t.setValue(this.plugin.settings.templates?.page || "").onChange(async v => {
        this.plugin.settings.templates.page = v; await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName("Template: selection")
      .addTextArea(t => t.setValue(this.plugin.settings.templates?.selection || "").onChange(async v => {
        this.plugin.settings.templates.selection = v; await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName("Template: link")
      .addTextArea(t => t.setValue(this.plugin.settings.templates?.link || "").onChange(async v => {
        this.plugin.settings.templates.link = v; await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName("Template: image")
      .addTextArea(t => t.setValue(this.plugin.settings.templates?.image || "").onChange(async v => {
        this.plugin.settings.templates.image = v; await this.plugin.saveSettings();
      }));

    new Setting(containerEl)
      .setName("Default folder")
      .addText(t => t.setValue(this.plugin.settings.defaultFolder).onChange(async v => {
        this.plugin.settings.defaultFolder = v || "Inbox";
        await this.plugin.saveSettings();
      }));
  }
}
