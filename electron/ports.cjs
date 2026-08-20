const { execFile } = require('node:child_process')
const { promisify } = require('node:util')

const execFileAsync = promisify(execFile)

/**
 * @param {string} address
 * @returns {number} lower is better
 */
function addressScore(address) {
  if (address === '127.0.0.1' || address === '::1') return 0
  if (address === '*' || address === '0.0.0.0' || address === '::') return 1
  if (address.includes(':')) return 3
  return 2
}

/**
 * @param {number} pid
 * @returns {Promise<string | null>}
 */
async function getProcessCwd(pid) {
  try {
    const { stdout } = await execFileAsync('lsof', [
      '-a',
      '-p',
      String(pid),
      '-d',
      'cwd',
      '-Fn',
    ])
    const line = stdout
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.startsWith('n'))
    if (!line) return null
    const cwd = line.slice(1)
    if (!cwd || cwd === '/') return null
    return cwd
  } catch {
    return null
  }
}

/**
 * @returns {Promise<Array<{
 *   port: number
 *   address: string
 *   pid: number
 *   command: string
 *   user: string
 *   cwd: string | null
 *   protocol: 'tcp'
 * }>>}
 */
async function listListeningPorts() {
  let stdout = ''
  try {
    ;({ stdout } = await execFileAsync('lsof', [
      '-nP',
      '-iTCP',
      '-sTCP:LISTEN',
    ]))
  } catch (err) {
    if (err && typeof err === 'object' && 'stdout' in err && err.stdout) {
      stdout = String(err.stdout)
    } else {
      return []
    }
  }

  const lines = stdout.trim().split('\n').slice(1)
  /** @type {Map<string, any>} */
  const entries = new Map()
  /** @type {Set<number>} */
  const pids = new Set()

  for (const line of lines) {
    const listen = line.match(/TCP\s+(\S+):(\d+)\s+\(LISTEN\)/)
    if (!listen) continue

    const parts = line.trim().split(/\s+/)
    if (parts.length < 3) continue

    const command = parts[0]
    const pid = Number(parts[1])
    const user = parts[2]
    const address = listen[1]
    const port = Number(listen[2])

    if (!Number.isFinite(pid) || !Number.isFinite(port)) continue

    const key = `${pid}:${port}`
    const existing = entries.get(key)
    const score = addressScore(address)
    if (existing && addressScore(existing.address) <= score) continue

    entries.set(key, {
      port,
      address,
      pid,
      command,
      user,
      cwd: null,
      protocol: 'tcp',
    })
    pids.add(pid)
  }

  const cwdByPid = new Map()
  await Promise.all(
    [...pids].map(async (pid) => {
      cwdByPid.set(pid, await getProcessCwd(pid))
    }),
  )

  for (const entry of entries.values()) {
    entry.cwd = cwdByPid.get(entry.pid) ?? null
  }

  return [...entries.values()].sort((a, b) => a.port - b.port || a.pid - b.pid)
}

/**
 * @param {number} pid
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
function killProcess(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return { ok: false, error: 'Invalid PID' }
  }
  if (pid === process.pid) {
    return { ok: false, error: 'Cannot kill PortWatch itself' }
  }

  try {
    process.kill(pid, 'SIGTERM')
    return { ok: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to kill process'
    return { ok: false, error: message }
  }
}

module.exports = { listListeningPorts, killProcess }
