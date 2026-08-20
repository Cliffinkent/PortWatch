import type { PortEntry } from '../vite-env'

/** Truncated lsof command names that are macOS / system ballast. */
const SYSTEM_COMMANDS = new Set([
  'controlce',
  'controlcenter',
  'rapportd',
  'cupsd',
  'syslogd',
  'mdnsresponder',
  'sharingd',
  'bluetoothd',
  'identityservicesd',
  'airplayxpcagent',
  'airplayuiagent',
  'coreaudiod',
  'configd',
  'distnoted',
  'notifyd',
  'usereventagent',
  'windowserver',
  'loginwindow',
  'finder',
  'dock',
  'systemuiserver',
  'cfprefsd',
  'universalacces',
  'universalcontro',
  'biometrickitd',
  'wallpaperagent',
  'fileproviderd',
  'bird',
  'cloudd',
  'nsurlsessiond',
  'trustd',
  'securityd',
  'apsd',
  'timed',
  'powerd',
  'thermald',
  'wifip2pd',
  'replicatord',
  'knowledge-agen',
  'assistantd',
  'imagent',
  'callservicesd',
  'gamecontroller',
  'gamepolicyd',
  'photolibraryd',
  'mediaanalysisd',
  'corespotlightd',
  'spotlight',
  'searchpartyuse',
  'nearbyinteract',
  'continuitycapt',
  'avatarposter',
  'sidecarrelay',
  'universalcontr',
])

const SYSTEM_PREFIXES = [
  'com.apple.',
  'apple',
  'core',
  'nsurl',
  'cfnetwork',
]

export function isSystemProcess(entry: PortEntry): boolean {
  const cmd = entry.command.toLowerCase()
  if (SYSTEM_COMMANDS.has(cmd)) return true
  return SYSTEM_PREFIXES.some((prefix) => cmd.startsWith(prefix))
}

export function entryUrl(entry: Pick<PortEntry, 'port' | 'address'>): string {
  const host = displayHost(entry.address)
  return `http://${host}:${entry.port}`
}

export function displayHost(address: string): string {
  if (!address || address === '*' || address === '0.0.0.0' || address === '::') {
    return 'localhost'
  }
  if (address === '::1') return 'localhost'
  return address
}

export function entryKey(entry: PortEntry): string {
  return `${entry.pid}-${entry.port}-${entry.address}`
}
