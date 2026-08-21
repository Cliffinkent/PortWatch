# PortWatch

**Local harbor control for developers.**

PortWatch is a small Electron app that shows every TCP port listening on your machine. From one window you can open a service in the browser, copy its URL, jump to the process folder, pin favorite berths, hide system ballast, or **sink** a process when it’s overstayed its welcome.

Built for day-to-day localhost chaos — Vite on 5173, Next on 3000, that mystery `node` you forgot about.

---

## Requirements

- **macOS** (uses `lsof` for port discovery; Finder for folders)
- **Node.js** 20+ recommended
- npm (comes with Node)

---

## Quick start

```bash
git clone https://github.com/Cliffinkent/PortWatch.git
cd PortWatch
npm install
npm run app
```

`npm run app` starts the Vite UI and opens the Electron window. That’s the full experience — port listing, open/copy/folder, and sink all need Electron.

> **Chart note:** `npm run dev` alone only serves the React UI in a browser. Without Electron there is no bridge to the machine, so you’ll see a “run inside Electron” message instead of live ports.

---

## What you can do aboard

| Action | What it does |
| --- | --- |
| **Scan** | Lists listening TCP ports (auto-refreshes every 2 seconds) |
| **Filter** | Search by port, process name, PID, or folder |
| **Hide system** | Keeps macOS system listeners out of the list (on by default) |
| **Pin** | Stars a port so it stays on top; if nothing is listening you get a “quiet berth” |
| **Open** | Opens `http://localhost:<port>` (or the bound address) in your browser |
| **Copy** | Copies that URL to the clipboard |
| **Folder** | Reveals the process working directory in Finder (when known) |
| **Sink** | Sends `SIGTERM` to the process — with a crack-and-dive animation |

Pins and the “Hide system” toggle are stored in **localStorage** on your machine only. Nothing is sent anywhere.

---

## How it’s built

PortWatch is a classic Electron + Vite + React stack:

```
┌─────────────────────┐     IPC      ┌──────────────────────────┐
│  React UI (Vite)    │◄────────────►│  Electron main process   │
│  src/               │   preload    │  electron/               │
│  list / pin / sink  │              │  lsof · kill · shell     │
└─────────────────────┘              └──────────────────────────┘
```

- **`electron/`** — main process, preload bridge, and port helpers  
  - `ports.cjs` runs `lsof` to find listeners and resolve each process’s cwd  
  - `main.cjs` owns the window and IPC (list, sink, open browser/folder, clipboard)  
  - `preload.cjs` exposes a small `window.portwatch` API to the renderer  
- **`src/`** — React UI (harbor theme, animations, pins, filters)  
  - `lib/ports.ts` — system-process heuristics, URL helpers  
  - `lib/prefs.ts` — localStorage for pins / hide-system  
- **Vite** serves the UI in development; Electron loads that URL while you work  

In short: the UI is the bridge deck; Electron is the engine room.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run app` | **Run PortWatch** (Vite + Electron together) |
| `npm run dev` | UI only (no port control) |
| `npm run build` | Typecheck + production Vite build |
| `npm run lint` | Lint with oxlint |

---

## Safety

- **Sink is immediate.** It sends `SIGTERM` — no confirm dialog. Don’t sink what you don’t recognize, especially system-looking processes if you’ve turned “Hide system” off.
- PortWatch will refuse to sink its own process.
- Prefer sinking your own dev servers (`node`, `vite`, etc.) rather than anything Apple-shaped.

---

## License

No license file yet — add one if you redistribute. For now, treat it as source-available under the author’s GitHub account.

Fair winds, and may your ports be intentional.
