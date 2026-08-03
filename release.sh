#!/bin/bash
set -e
npm run build
rm -rf release && mkdir -p release
zip -j release/obsidian-quick-capture-1.3.0-plugin.zip \
  obsidian-plugin/main.js obsidian-plugin/manifest.json obsidian-plugin/versions.json
cd browser-extension/dist
zip -r ../../release/obsidian-quick-capture-1.3.0-extension.zip .
cd ../..
echo "✅ Архивы в release/"
