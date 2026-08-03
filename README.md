# Obsidian Quick Capture

One-click capture from your browser to your Obsidian vault.
100% local: no cloud, no accounts, no third-party APIs.

Two components talk over a localhost HTTP API:

- Browser Extension (Chrome / Edge / Brave, Manifest V3, React)
- Obsidian Plugin (local API at http://127.0.0.1:27124)

## Features

- Save page, selection, link or image from the right-click menu
- On-page chooser modal: pick a folder, create a new note or append
  to an existing one (with search)
- Clipper mode: hover any block on a page and capture just that element
- Offline queue: if Obsidian is closed, saves are queued and synced
  automatically when it comes back
- Auto tags by domain (#instagram, #youtube, #github, ...)
- Duplicate protection: same source URL offers append instead of a new note
- Smart file names: 2026-08-03-my-note.md
- Recent folders as one-click chips
- Custom Markdown templates per note type
- Optional local image download into attachments/
- Obsidian-style UI, light/dark theme

## How it works

    Browser Extension
          |  HTTP + Bearer token (127.0.0.1:27124)
    Obsidian Plugin
          |  Obsidian API
    Your Vault

Nothing ever leaves your machine.

## Requirements

- Obsidian desktop (1.0+)
- Chrome, Edge or Brave
- Node.js 18+ (only to build from source)

## Install (from a release)

1. Download the latest release archives.
2. Plugin: unzip the plugin archive into
   <vault>/.obsidian/plugins/obsidian-quick-capture/
   (or install via BRAT: add this repository URL as a beta plugin).
3. Extension: unzip the extension archive, open chrome://extensions,
   enable Developer mode, Load unpacked -> the unzipped folder.
4. In Obsidian: enable "Quick Capture" in Community plugins,
   open plugin settings and copy the API Token.
5. In the extension popup: Settings -> paste the token -> Save.
   Green "connected" means everything works.

## Install (from source)

    git clone https://github.com/YOUR_LOGIN/obsidian-quick-capture.git
    cd obsidian-quick-capture
    npm install
    npm run build

Then copy obsidian-plugin/main.js, manifest.json and versions.json into
<vault>/.obsidian/plugins/obsidian-quick-capture/, and load
browser-extension/dist as an unpacked extension.

## Usage

Right-click menu:

- Save page / selection / link / image to Obsidian (quick save)
- Clip element on page... (capture a single block)
- Save to Obsidian... (choose folder / note)

Hotkeys:

- Ctrl/Cmd + Shift + O  quick save
- Ctrl/Cmd + Shift + P  open chooser

Chooser modal:

- Esc closes, Ctrl/Cmd + Enter saves
- Tabs: New note / Append to note
- Recent folders appear as chips

## Note templates

Plugin settings accept custom templates per type (page / selection /
link / image). Variables:

    {title} {url} {date} {time} {content} {selection} {image} {type}

Leave a template empty to use the built-in layout.

## Local API

    GET  /health   no auth   ping
    GET  /folders  token     list vault folders
    GET  /files    token     list markdown files
    POST /save     token     create or append a note

Example:

    curl -H "Authorization: Bearer YOUR_TOKEN" http://127.0.0.1:27124/folders

## Troubleshooting

- "offline" in popup: Obsidian is closed or the plugin is disabled.
  Saves made while offline are queued and synced automatically.
- 401 Unauthorized: token mismatch between plugin and extension.
- Port busy: change the port in plugin settings, restart Obsidian,
  update the port in extension settings.
- Extension icon missing: remove the extension and Load unpacked again
  (Chrome caches icons).

## Development

    npm run dev:plugin   # watch build for the plugin
    npm run dev:ext      # watch build for the extension
    ./release.sh         # build release zips into release/

## Roadmap

- Fuzzy search + keyboard navigation in the chooser
- Daily note mode
- Structured parsers (Instagram, YouTube, X)
- Obsidian status-bar indicator
- Chrome Web Store and Obsidian Community Plugins submission

## License

MIT
