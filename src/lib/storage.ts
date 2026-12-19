// Thin localStorage wrapper. Every key is prefixed with "sl." so "Reset demo" can clear them all.
const PREFIX = 'sl.'

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function save<T>(key: string, value: T) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* storage full or disabled — the demo keeps working in memory */
  }
}

export function has(key: string) {
  try {
    return localStorage.getItem(PREFIX + key) !== null
  } catch {
    return false
  }
}

/** Remove all demo state (jobs, runs, filters). Theme is kept. */
export function resetDemoStorage() {
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith(PREFIX) && k !== PREFIX + 'theme') keys.push(k)
  }
  keys.forEach((k) => localStorage.removeItem(k))
}
