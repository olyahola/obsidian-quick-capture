import { Notice } from "obsidian";
import * as http from "http";
import type QuickCapturePlugin from "./main";
import { handleRequest } from "./handlers";

let server: http.Server | null = null;

export function startServer(plugin: QuickCapturePlugin): void {
  if (server) return;

  server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

    const auth = String(req.headers.authorization || "");
    if (!auth.startsWith("Bearer ") || auth.slice(7) !== plugin.settings.token) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ success: false, error: "Unauthorized" }));
      return;
    }

    let body = "";
    req.on("data", c => { body += c; if (body.length > 10_000_000) req.destroy(); });
    req.on("end", async () => {
      try {
        const result = await handleRequest(plugin, req.url || "/", req.method || "GET", body);
        res.writeHead(result.status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result.body));
      } catch (e: any) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: false, error: e?.message || "Internal error" }));
      }
    });
  });

  server.on("error", (e: any) => {
    if (e?.code === "EADDRINUSE") new Notice(`Quick Capture: port ${plugin.settings.port} is busy`);
    server = null;
  });

  server.listen(plugin.settings.port, "127.0.0.1", () => {
    new Notice(`Quick Capture API: 127.0.0.1:${plugin.settings.port}`);
  });
}

export function stopServer(): void {
  if (server) { server.close(); server = null; }
}
