const express = require('express')
const storage = require('../storage/database')
const crypto = require('crypto')
const { accountId, storageId } = require('../filters/filterStore')
const router = express.Router()
let data
let queue = Promise.resolve()
async function initialize() {
  if (!data) data = storage.collection('positions')
}
function identity(req) {
  const key = req.method === 'GET' ? req.query.key : req.body.key
  if (typeof key !== 'string' || key.length > 4096)
    throw Object.assign(new Error('Invalid list key'), { status: 400 })
  const context = JSON.parse(key)
  if (
    context.accountId !== accountId(req) ||
    context.profileId !== req.viewerProfile.id
  )
    throw Object.assign(new Error('Account changed'), { status: 403 })
  if (
    !['index', 'watched', 'favorites', 'popular', 'downloads'].includes(
      context.mode
    )
  )
    throw Object.assign(new Error('Invalid list mode'), { status: 400 })
  return (
    storageId(req) + ':' + crypto.createHash('sha256').update(key).digest('hex')
  )
}
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.get('/', async (req, res) => {
  try {
    const id = identity(req)
    await queue
    await initialize()
    let saved = data[id]
    if (!saved && req.viewerProfile.inheritsLegacy) {
      const legacy = JSON.parse(req.query.key)
      delete legacy.profileId
      const oldKey =
        accountId(req) +
        ':' +
        crypto.createHash('sha256').update(JSON.stringify(legacy)).digest('hex')
      if (data[oldKey]) saved = { ...data[oldKey], revision: 0 }
    }
    res.json(saved || { revision: 0, position: null, updatedAt: 0 })
  } catch (error) {
    res
      .status(error.status || 500)
      .json({ error: true, message: 'Could not load list position' })
  }
})
router.put('/', async (req, res) => {
  try {
    const id = identity(req)
    const input = req.body.position
    let position = null
    if (input !== null) {
      if (
        !input ||
        !/^\d+$/.test(input.gid) ||
        !Number.isSafeInteger(input.index) ||
        input.index < 0 ||
        input.index > 10000000 ||
        !Number.isFinite(input.offset) ||
        Math.abs(input.offset) > 1000 ||
        (input.cursor !== null &&
          (typeof input.cursor !== 'string' || input.cursor.length > 2048))
      )
        throw Object.assign(new Error('Invalid position'), { status: 400 })
      position = {
        gid: input.gid,
        index: input.index,
        offset: input.offset,
        cursor: input.cursor,
      }
    }
    const operation = queue.then(async () => {
      await initialize()
      const previous = data[id] || { revision: 0 }
      if (req.body.expectedRevision !== previous.revision)
        throw Object.assign(new Error('Position changed on another device'), {
          status: 409,
        })
      const result = {
        revision: previous.revision + 1,
        position,
        updatedAt: Date.now(),
      }
      const next = { ...data, [id]: result }
      // Bound storage, including reset tombstones which prevent old devices reviving a cursor.
      const ids = Object.keys(next).sort(
        (a, b) => next[b].updatedAt - next[a].updatedAt
      )
      ids.slice(500).forEach((key) => delete next[key])
      storage.replace('positions', next)
      data = next
      return result
    })
    queue = operation.catch(() => {})
    res.json(await operation)
  } catch (error) {
    res.status(error.status || 500).json({
      error: true,
      message: error.status ? error.message : 'Could not save list position',
    })
  }
})
router.deleteProfileData = (profileId) => {
  const operation = queue.then(async () => {
    await initialize()
    const next = { ...data }
    Object.keys(next)
      .filter((key) => key.includes(':person:' + profileId + ':'))
      .forEach((key) => delete next[key])
    storage.replace('positions', next)
    data = next
  })
  queue = operation.catch(() => {})
  return operation
}
module.exports = router
