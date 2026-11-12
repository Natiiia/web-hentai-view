const { serialize, deserialize } = require('v8')
const MAX_ENTRIES = 128
const MAX_BYTES = 16 * 1024 * 1024
const MAX_ENTRY_BYTES = 1024 * 1024
const entries = new Map()
let bytes = 0
function remove(key) {
  const value = entries.get(key)
  if (!value) return 0
  bytes -= value.bytes
  entries.delete(key)
  return 1
}
function expire() {
  const now = Date.now()
  for (const [key, value] of entries)
    if (value.expires && value.expires <= now) remove(key)
}
const expiryTimer = setInterval(expire, 60000)
expiryTimer.unref()
module.exports = {
  get(key) {
    const value = entries.get(key)
    if (!value) return undefined
    if (value.expires && value.expires <= Date.now()) {
      remove(key)
      return undefined
    }
    entries.delete(key)
    entries.set(key, value)
    // Keep callers isolated from cache mutations, matching the existing contract.
    return deserialize(value.data)
  },
  set(key, value, ttl = 600) {
    const data = serialize(value)
    const size = data.length + Buffer.byteLength(String(key)) + 128
    remove(key)
    expire()
    if (size > MAX_ENTRY_BYTES) return false
    while (entries.size >= MAX_ENTRIES || bytes + size > MAX_BYTES)
      remove(entries.keys().next().value)
    entries.set(key, {
      data,
      bytes: size,
      expires: ttl ? Date.now() + ttl * 1000 : 0,
    })
    bytes += size
    return true
  },
  del(keys) {
    return (Array.isArray(keys) ? keys : [keys]).reduce(
      (count, key) => count + remove(key),
      0
    )
  },
  keys() {
    expire()
    return [...entries.keys()]
  },
  flushAll() {
    entries.clear()
    bytes = 0
  },
}
