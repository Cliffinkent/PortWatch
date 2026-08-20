export type Prefs = {
  hideSystem: boolean
  pinnedPorts: number[]
}

const PREFS_KEY = 'portwatch.prefs'

const DEFAULT_PREFS: Prefs = {
  hideSystem: true,
  pinnedPorts: [],
}

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (!raw) return { ...DEFAULT_PREFS }
    const parsed = JSON.parse(raw) as Partial<Prefs>
    return {
      hideSystem:
        typeof parsed.hideSystem === 'boolean'
          ? parsed.hideSystem
          : DEFAULT_PREFS.hideSystem,
      pinnedPorts: Array.isArray(parsed.pinnedPorts)
        ? parsed.pinnedPorts
            .map(Number)
            .filter((n) => Number.isInteger(n) && n > 0 && n < 65536)
        : [],
    }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export function savePrefs(prefs: Prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
}
