const Axios = require('axios')
const cache = require('../cache')
const pending = new Map()
// Cancel a shared upstream request only after its final consumer leaves.
module.exports = async function sharedRequest(req, res, key, ttl, operation) {
  const cached = cache.get(key)
  if (cached !== undefined) return cached
  let entry = pending.get(key)
  if (!entry) {
    const source = Axios.CancelToken.source()
    entry = { source, users: 0, done: false }
    const current = entry
    entry.promise = Promise.resolve()
      .then(() => operation(source.token))
      .then((value) => {
        if (!source.token.reason) cache.set(key, value, ttl)
        return value
      })
      .finally(() => {
        current.done = true
        if (pending.get(key) === current) pending.delete(key)
      })
    pending.set(key, entry)
  }
  entry.users++
  const current = entry
  let released = false
  const release = () => {
    if (released) return
    released = true
    current.users--
    if (!current.users && !current.done) {
      if (pending.get(key) === current) pending.delete(key)
      current.source.cancel('No active consumers')
    }
  }
  res.once('close', release)
  try {
    return await entry.promise
  } catch (error) {
    if (res.destroyed && Axios.isCancel(error)) return
    throw error
  } finally {
    res.removeListener('close', release)
    release()
  }
}
