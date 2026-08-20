import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useEffectEvent, useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import { displayHost, entryKey, entryUrl, isSystemProcess } from './lib/ports'
import { loadPrefs, savePrefs } from './lib/prefs'
import type { PortEntry } from './vite-env'
import './App.css'

type Toast = { id: number; message: string; tone: 'ok' | 'err' }
type SinkPhase = 'crack' | 'dive'
type SinkingState = Record<string, { entry: PortEntry; phase: SinkPhase }>

type LiveRow = { kind: 'live'; entry: PortEntry }
type QuietRow = { kind: 'quiet'; port: number }
type DisplayRow = LiveRow | QuietRow

const REFRESH_MS = 2000
const CRACK_MS = 480
const DIVE_MS = 1350

function folderName(cwd: string | null) {
  if (!cwd) return null
  const parts = cwd.split('/').filter(Boolean)
  return parts[parts.length - 1] ?? cwd
}

function rowKey(row: DisplayRow) {
  return row.kind === 'live' ? entryKey(row.entry) : `quiet-${row.port}`
}

function PortRow({
  entry,
  onOpen,
  onCopy,
  onFolder,
  onSink,
  onTogglePin,
  busy,
  sinkPhase,
  pinned,
}: {
  entry: PortEntry
  onOpen: () => void
  onCopy: () => void
  onFolder: () => void
  onSink: () => void
  onTogglePin: () => void
  busy: boolean
  sinkPhase: SinkPhase | null
  pinned: boolean
}) {
  const folder = folderName(entry.cwd)
  const [rippling, setRippling] = useState(false)
  const [ripple, setRipple] = useState({ x: 50, y: 50 })
  const isSinking = sinkPhase !== null

  function handleMouseMove(event: MouseEvent<HTMLLIElement>) {
    if (isSinking) return
    const rect = event.currentTarget.getBoundingClientRect()
    setRipple({
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    })
    setRippling(true)
  }

  const className = [
    'port-row',
    pinned ? 'is-pinned' : '',
    rippling && !isSinking ? 'is-rippling' : '',
    sinkPhase === 'crack' ? 'is-cracking' : '',
    sinkPhase === 'dive' ? 'is-diving' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <motion.li
      layout={!isSinking}
      className={className}
      style={
        {
          '--rx': `${ripple.x}%`,
          '--ry': `${ripple.y}%`,
        } as CSSProperties
      }
      onMouseMove={handleMouseMove}
      onMouseEnter={() => {
        if (!isSinking) setRippling(true)
      }}
      onMouseLeave={() => setRippling(false)}
      initial={{ opacity: 0, y: 10, scale: 1, rotate: 0, filter: 'blur(0px)' }}
      animate={
        sinkPhase === 'dive'
          ? {
              opacity: 0,
              y: 64,
              scale: 0.97,
              rotate: 1.1,
              filter: 'blur(7px)',
            }
          : sinkPhase === 'crack'
            ? {
                opacity: 1,
                y: 3,
                scale: 1.005,
                rotate: -0.45,
                filter: 'blur(0px)',
              }
            : {
                opacity: 1,
                y: 0,
                scale: 1,
                rotate: 0,
                filter: 'blur(0px)',
              }
      }
      exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: 'hidden' }}
      transition={
        sinkPhase === 'dive'
          ? {
              duration: DIVE_MS / 1000,
              ease: [0.22, 0.15, 0.28, 1],
              opacity: { duration: DIVE_MS / 1000, ease: [0.35, 0.05, 0.55, 1] },
              y: { duration: DIVE_MS / 1000, ease: [0.25, 0.12, 0.3, 1] },
              filter: { duration: DIVE_MS / 1000, ease: [0.4, 0, 0.65, 1] },
              scale: { duration: DIVE_MS / 1000, ease: 'easeOut' },
              rotate: { duration: DIVE_MS / 1000, ease: 'easeOut' },
            }
          : sinkPhase === 'crack'
            ? { duration: 0.22, ease: 'easeOut' }
            : { type: 'spring', stiffness: 420, damping: 32 }
      }
    >
      <span className="port-ripple" aria-hidden />
      <span className="port-ripple port-ripple-delayed" aria-hidden />
      <span className="sink-wash" aria-hidden />
      <svg className="port-cracks" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden>
        <path className="crack crack-a" d="M40 8 L92 28 L118 18 L168 52 L198 34 L248 70" />
        <path className="crack crack-b" d="M210 6 L248 30 L276 22 L318 58 L360 40" />
        <path className="crack crack-c" d="M120 48 L148 62 L170 54" />
        <path className="crack crack-glow" d="M40 8 L92 28 L118 18 L168 52 L198 34 L248 70" />
      </svg>

      <button
        type="button"
        className={`pin-btn${pinned ? ' is-on' : ''}`}
        onClick={(event) => {
          event.stopPropagation()
          onTogglePin()
        }}
        disabled={isSinking}
        title={pinned ? 'Unpin berth' : 'Pin berth'}
        aria-label={pinned ? `Unpin port ${entry.port}` : `Pin port ${entry.port}`}
        aria-pressed={pinned}
      >
        <PinIcon filled={pinned} />
      </button>

      <button
        type="button"
        className="port-main"
        onClick={onOpen}
        title="Open in browser"
        disabled={isSinking}
      >
        <span className="port-beacon" aria-hidden />
        <span className="port-number">{entry.port}</span>
        <span className="port-meta">
          <span className="port-command">{entry.command}</span>
          <span className="port-sub">
            pid {entry.pid}
            <span className="dot">·</span>
            {displayHost(entry.address)}
            {folder ? (
              <>
                <span className="dot">·</span>
                <span className="port-folder-hint">{folder}</span>
              </>
            ) : null}
          </span>
        </span>
      </button>

      <div className="port-actions">
        <button
          type="button"
          className="action"
          onClick={onOpen}
          disabled={isSinking}
          title="Open in browser"
          aria-label={`Open port ${entry.port} in browser`}
        >
          <BrowserIcon />
          <span>Open</span>
        </button>
        <button
          type="button"
          className="action"
          onClick={onCopy}
          disabled={isSinking}
          title="Copy URL"
          aria-label={`Copy URL for port ${entry.port}`}
        >
          <CopyIcon />
          <span>Copy</span>
        </button>
        <button
          type="button"
          className="action"
          onClick={onFolder}
          disabled={isSinking || !entry.cwd}
          title={entry.cwd ? `Reveal ${entry.cwd}` : 'No local folder found'}
          aria-label="Open local folder"
        >
          <FolderIcon />
          <span>Folder</span>
        </button>
        <button
          type="button"
          className="action action-sink"
          onClick={onSink}
          disabled={busy || isSinking}
          title="Sink this process"
          aria-label={`Sink process ${entry.pid}`}
        >
          <SinkIcon />
          <span>Sink</span>
        </button>
      </div>
    </motion.li>
  )
}

function QuietBerth({
  port,
  onTogglePin,
}: {
  port: number
  onTogglePin: () => void
}) {
  return (
    <motion.li
      layout
      className="port-row is-pinned is-quiet"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0, marginBottom: 0, overflow: 'hidden' }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
    >
      <button
        type="button"
        className="pin-btn is-on"
        onClick={(event) => {
          event.stopPropagation()
          onTogglePin()
        }}
        title="Unpin berth"
        aria-label={`Unpin port ${port}`}
        aria-pressed
      >
        <PinIcon filled />
      </button>

      <div className="port-main quiet-main">
        <span className="port-beacon is-quiet-beacon" aria-hidden />
        <span className="port-number">{port}</span>
        <span className="port-meta">
          <span className="port-command">Quiet berth</span>
          <span className="port-sub">Pinned — awaiting a listener</span>
        </span>
      </div>
    </motion.li>
  )
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), [])
  const [ports, setPorts] = useState<PortEntry[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyPid, setBusyPid] = useState<number | null>(null)
  const [sinking, setSinking] = useState<SinkingState>({})
  const [hideSystem, setHideSystem] = useState(initialPrefs.hideSystem)
  const [pinnedPorts, setPinnedPorts] = useState<number[]>(initialPrefs.pinnedPorts)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [tick, setTick] = useState(0)
  const hasApi = typeof window !== 'undefined' && Boolean(window.portwatch)

  useEffect(() => {
    savePrefs({ hideSystem, pinnedPorts })
  }, [hideSystem, pinnedPorts])

  const pushToast = useEffectEvent((message: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 2600)
  })

  const refresh = useEffectEvent(async () => {
    if (!window.portwatch) {
      setLoading(false)
      return
    }
    try {
      const next = await window.portwatch.listPorts()
      setPorts(next)
      setTick((t) => t + 1)
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to scan ports', 'err')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), REFRESH_MS)
    return () => window.clearInterval(id)
  }, [])

  const pinnedSet = useMemo(() => new Set(pinnedPorts), [pinnedPorts])

  const systemHiddenCount = useMemo(() => {
    if (!hideSystem) return 0
    return ports.filter((p) => isSystemProcess(p)).length
  }, [ports, hideSystem])

  const displayed = useMemo(() => {
    const q = query.trim().toLowerCase()
    let live = ports

    if (hideSystem) {
      live = live.filter((p) => !isSystemProcess(p) || pinnedSet.has(p.port))
    }

    if (q) {
      live = live.filter((p) => {
        const hay = [String(p.port), p.command, p.cwd ?? '', String(p.pid), p.address]
          .join(' ')
          .toLowerCase()
        return hay.includes(q)
      })
    }

    const map = new Map<string, PortEntry>()
    for (const entry of live) {
      map.set(entryKey(entry), entry)
    }
    for (const { entry } of Object.values(sinking)) {
      map.set(entryKey(entry), entry)
    }

    const liveRows: LiveRow[] = [...map.values()].map((entry) => ({ kind: 'live', entry }))

    const listeningPorts = new Set([...map.values()].map((e) => e.port))
    const quietRows: QuietRow[] = pinnedPorts
      .filter((port) => !listeningPorts.has(port))
      .filter((port) => {
        if (!q) return true
        return String(port).includes(q)
      })
      .map((port) => ({ kind: 'quiet', port }))

    const pinRank = (port: number) => {
      const idx = pinnedPorts.indexOf(port)
      return idx === -1 ? Number.POSITIVE_INFINITY : idx
    }

    const rows: DisplayRow[] = [...liveRows, ...quietRows]
    rows.sort((a, b) => {
      const portA = a.kind === 'live' ? a.entry.port : a.port
      const portB = b.kind === 'live' ? b.entry.port : b.port
      const pinnedA = pinnedSet.has(portA)
      const pinnedB = pinnedSet.has(portB)
      if (pinnedA !== pinnedB) return pinnedA ? -1 : 1
      if (pinnedA && pinnedB) {
        const rank = pinRank(portA) - pinRank(portB)
        if (rank !== 0) return rank
      }
      if (a.kind !== b.kind) return a.kind === 'live' ? -1 : 1
      if (a.kind === 'live' && b.kind === 'live') {
        return a.entry.port - b.entry.port || a.entry.pid - b.entry.pid
      }
      return portA - portB
    })

    return rows
  }, [ports, query, hideSystem, pinnedPorts, pinnedSet, sinking])

  function togglePin(port: number) {
    const alreadyPinned = pinnedSet.has(port)
    setPinnedPorts((prev) =>
      alreadyPinned ? prev.filter((p) => p !== port) : [...prev, port],
    )
    pushToast(alreadyPinned ? `Unpinned :${port}` : `Pinned :${port}`)
  }

  async function handleOpen(entry: PortEntry) {
    if (!window.portwatch) return
    const result = await window.portwatch.openBrowser(entry.port, entry.address)
    if ('error' in result && result.error) pushToast(result.error, 'err')
    else pushToast(`Opened :${entry.port}`)
  }

  async function handleCopy(entry: PortEntry) {
    const url = entryUrl(entry)
    try {
      if (window.portwatch?.copyText) {
        await window.portwatch.copyText(url)
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
      } else {
        throw new Error('Clipboard unavailable')
      }
      pushToast(`Copied ${url}`)
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not copy URL', 'err')
    }
  }

  async function handleFolder(entry: PortEntry) {
    if (!window.portwatch || !entry.cwd) {
      pushToast('No local folder for this process', 'err')
      return
    }
    const result = await window.portwatch.openFolder(entry.cwd)
    if (!result.ok) pushToast(result.error, 'err')
    else pushToast(`Opened ${folderName(entry.cwd)}`)
  }

  async function handleSink(entry: PortEntry) {
    if (!window.portwatch) return
    const key = entryKey(entry)
    if (sinking[key]) return

    setBusyPid(entry.pid)
    setSinking((prev) => ({ ...prev, [key]: { entry, phase: 'crack' } }))

    const result = await window.portwatch.kill(entry.pid)
    if (!result.ok) {
      setSinking((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
      setBusyPid(null)
      pushToast(result.error, 'err')
      return
    }

    pushToast(`Sank ${entry.command} (pid ${entry.pid})`)

    window.setTimeout(() => {
      setSinking((prev) => {
        if (!prev[key]) return prev
        return { ...prev, [key]: { entry, phase: 'dive' } }
      })
    }, CRACK_MS)

    window.setTimeout(() => {
      setSinking((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
      setPorts((prev) => prev.filter((p) => p.pid !== entry.pid))
      setBusyPid(null)
      void refresh()
    }, CRACK_MS + DIVE_MS)
  }

  const visibleLiveCount = displayed.filter((r) => r.kind === 'live').length

  return (
    <div className="shell">
      <div className="sky" aria-hidden />
      <div className="waves" aria-hidden />

      <header className="top">
        <div className="brand-block">
          <p className="eyebrow">local harbor control</p>
          <h1 className="brand">PortWatch</h1>
          <p className="tagline">See what&apos;s listening. Launch it, find it, or sink it.</p>
        </div>

        <div className="top-tools">
          <label className="search">
            <span className="sr-only">Filter ports</span>
            <SearchIcon />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by port, process, folder…"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button
            type="button"
            className={`tool-toggle${hideSystem ? ' is-on' : ''}`}
            onClick={() => setHideSystem((v) => !v)}
            aria-pressed={hideSystem}
            title={hideSystem ? 'Showing crew ports only' : 'Showing all ports including system'}
          >
            Hide system
          </button>
          <button type="button" className="refresh" onClick={() => void refresh()} title="Refresh now">
            <span className="refresh-pulse" data-tick={tick % 2} />
            Scan
          </button>
        </div>
      </header>

      <main className="deck">
        {!hasApi ? (
          <div className="empty">
            <h2>Run inside Electron</h2>
            <p>
              Use <code>npm run app</code> so PortWatch can read local ports and sink processes.
            </p>
          </div>
        ) : loading ? (
          <div className="empty">
            <h2>Scanning the harbor…</h2>
            <p>Looking for TCP listeners on this machine.</p>
          </div>
        ) : displayed.length === 0 ? (
          <div className="empty">
            <h2>{query ? 'Nothing matches' : hideSystem ? 'Harbor looks clear' : 'All quiet'}</h2>
            <p>
              {query
                ? 'Try another filter — or clear the search.'
                : hideSystem
                  ? 'No crew ports listening. Toggle “Hide system” to see ballast.'
                  : 'No TCP ports are listening right now.'}
            </p>
          </div>
        ) : (
          <ul className="port-list">
            <AnimatePresence mode="popLayout">
              {displayed.map((row) => {
                if (row.kind === 'quiet') {
                  return (
                    <QuietBerth
                      key={rowKey(row)}
                      port={row.port}
                      onTogglePin={() => togglePin(row.port)}
                    />
                  )
                }

                const key = entryKey(row.entry)
                return (
                  <PortRow
                    key={key}
                    entry={row.entry}
                    busy={busyPid === row.entry.pid}
                    sinkPhase={sinking[key]?.phase ?? null}
                    pinned={pinnedSet.has(row.entry.port)}
                    onOpen={() => void handleOpen(row.entry)}
                    onCopy={() => void handleCopy(row.entry)}
                    onFolder={() => void handleFolder(row.entry)}
                    onSink={() => void handleSink(row.entry)}
                    onTogglePin={() => togglePin(row.entry.port)}
                  />
                )
              })}
            </AnimatePresence>
          </ul>
        )}
      </main>

      <footer className="status-bar">
        <span>
          <span className="live-dot" />
          {visibleLiveCount} listening
          {systemHiddenCount > 0 ? ` · ${systemHiddenCount} system hidden` : ''}
          {pinnedPorts.length > 0 ? ` · ${pinnedPorts.length} pinned` : ''}
        </span>
        <span>auto-scan every {REFRESH_MS / 1000}s</span>
      </footer>

      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              className={`toast toast-${toast.tone}`}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
            >
              {toast.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function BrowserIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2 6h12" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="4.2" cy="4.5" r="0.6" fill="currentColor" />
      <circle cx="5.8" cy="4.5" r="0.6" fill="currentColor" />
    </svg>
  )
}

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.4" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.5 10.5h-.6A1.4 1.4 0 0 1 1.5 9.1V3.9A1.4 1.4 0 0 1 2.9 2.5h5.2A1.4 1.4 0 0 1 9.5 3.9v.6"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

function FolderIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M2.5 4.5h4l1.2 1.2H13.5v7H2.5v-8.2z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function SinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M2.5 5.5c1.2 1.2 2.4 1.8 3.5 1.8S8.3 6.7 9.5 5.5 11.9 3.7 13.5 3.7"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M2.5 9c1.2 1.2 2.4 1.8 3.5 1.8S8.3 10.2 9.5 9s2.4-1.8 4-1.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M8 7.5v5.2M6.2 11.2L8 13l1.8-1.8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PinIcon({ filled }: { filled?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M8 1.8l1.7 3.45 3.8.55-2.75 2.68.65 3.8L8 10.5l-3.4 1.78.65-3.8L2.5 5.8l3.8-.55L8 1.8z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
        fill={filled ? 'currentColor' : 'none'}
      />
    </svg>
  )
}
