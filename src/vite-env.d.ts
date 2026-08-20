/// <reference types="vite/client" />

export type PortEntry = {
  port: number
  address: string
  pid: number
  command: string
  user: string
  cwd: string | null
  protocol: 'tcp'
}

export type PortWatchApi = {
  listPorts: () => Promise<PortEntry[]>
  kill: (pid: number) => Promise<{ ok: true } | { ok: false; error: string }>
  openBrowser: (
    port: number,
    address: string,
  ) => Promise<{ ok: true; url: string } | { ok: false; error: string }>
  openFolder: (
    folderPath: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>
  copyText: (text: string) => Promise<{ ok: true } | { ok: false; error: string }>
}

declare global {
  interface Window {
    portwatch: PortWatchApi
  }
}

export {}
