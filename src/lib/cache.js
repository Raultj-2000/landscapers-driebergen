const TTL = 60 * 1000 // 60 seconds

export function getCache(key) {
  try {
    const raw = localStorage.getItem(`ld_${key}`)
    if (!raw) return null
    const { data, ts } = JSON.parse(raw)
    if (Date.now() - ts > TTL) return null
    return data
  } catch { return null }
}

export function setCache(key, data) {
  try {
    localStorage.setItem(`ld_${key}`, JSON.stringify({ data, ts: Date.now() }))
  } catch {}
}
