import esbuild from "esbuild";
import fs from "fs";
import { makeIcons } from "./make-icons.mjs";

await esbuild.build({
  entryPoints: ["src/background.ts", "src/content.ts", "src/content-ui.ts"],
  bundle: true,
  outdir: "dist",
  format: "iife",
  target: "es2020",
  sourcemap: false,
  logLevel: "info"
});

fs.copyFileSync("manifest.json", "dist/manifest.json");

fs.mkdirSync("dist/icons", { recursive: true });
const icons = makeIcons();
for (const [size, buf] of Object.entries(icons)) {
  fs.writeFileSync(`dist/icons/icon${size}.png`, buf);
}

console.log("✅ extension build complete -> browser-extension/dist");
