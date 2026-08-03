import esbuild from "esbuild";
import process from "process";
import builtins from "builtin-modules";

esbuild.build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: ["obsidian", "electron", ...builtins, ...builtins.map(m => `node:${m}`)],
  format: "cjs",
  target: "es2018",
  logLevel: "info",
  sourcemap: false,
  treeShaking: true,
  outfile: "main.js"
}).catch(() => process.exit(1));
