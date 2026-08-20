# PortWatch

A nautical little Electron app for whatever’s listening on localhost — open it, copy the URL, jump to the folder, pin favorites, or sink it.

## Run

```bash
npm install
npm run app
```

That starts Vite and opens the PortWatch window.

## What you get

- Live scan of listening TCP ports (refreshes every 2s)
- Filter by port, process, PID, or folder
- **Hide system** — keep macOS ballast out of the harbor (on by default)
- **Pin** — favorite ports stay on top; quiet berths show when they’re not listening
- **Open** — launch in your browser
- **Copy** — copy `http://localhost:<port>`
- **Folder** — reveal the process working directory
- **Sink** — send `SIGTERM` with a crack-and-dive animation

## Notes

- PortWatch needs the Electron shell (`npm run app`) for port listing and process control. `npm run dev` alone only shows the UI.
- Sinking a process is immediate — use carefully on system services.
- Pins and the “Hide system” preference are stored in localStorage on your machine only.
