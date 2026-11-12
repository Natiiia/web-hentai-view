const storage = require('../storage/database')
const { listProfiles } = require('../profiles/profileStore')
const cache = new Map()
const queues = new Map()
const batches = new Map()
const progressCounts = new Map()
async function load(id) {
  if (cache.has(id)) return cache.get(id)
  const value = storage.get('history', id, {
    history: [],
    searches: [],
    tags: [],
  })
  value.progress = storage.collection('progress:' + id)
  progressCounts.set(id, Object.keys(value.progress).length)
  value.searches = Array.isArray(value.searches) ? value.searches : []
  value.tags = Array.isArray(value.tags) ? value.tags : []
  cache.set(id, value)
  return value
}
async function persist(id, value, previous, changed, removed, metadata) {
  storage.open().transaction(() => {
    if (metadata) {
      const { progress, ...record } = value
      storage.put('history', id, record)
    }
    for (const key of changed)
      if (!removed.has(key))
        storage.put('progress:' + id, key, value.progress[key])
    for (const key of removed) storage.remove('progress:' + id, key)
  })()
  // Publish the draft only after the transaction commits; failures leave cache intact.
  let count = progressCounts.get(id)
  for (const key of changed) {
    if (removed.has(key)) continue
    if (!Object.prototype.hasOwnProperty.call(previous.progress, key)) count++
    previous.progress[key] = value.progress[key]
  }
  for (const key of removed) {
    if (Object.prototype.hasOwnProperty.call(previous.progress, key)) count--
    delete previous.progress[key]
  }
  value.progress = previous.progress
  progressCounts.set(id, count)
  cache.set(id, value)
}
function change(id, fn, metadata = true) {
  let batch = batches.get(id)
  if (!batch) {
    batch = []
    batches.set(id, batch)
    const operations = batch
    const drain = (queues.get(id) || Promise.resolve())
      .then(() => new Promise((resolve) => setTimeout(resolve, 25)))
      .then(async () => {
        batches.delete(id)
        const successful = []
        try {
          if (!(await listProfiles()).some((profile) => profile.id === id))
            throw Object.assign(new Error('Profile deleted'), {
              status: 409,
              code: 'PROFILE_REQUIRED',
            })
          const previous = await load(id)
          const next = {
            searches: [...(previous.searches || [])],
            tags: [...(previous.tags || [])],
            history: [...previous.history],
            progress: Object.create(previous.progress),
          }
          const changed = new Set()
          for (const operation of operations) {
            // All operation validation must precede mutation of this shared draft.
            try {
              successful.push({
                ...operation,
                result: operation.fn(next, changed),
              })
            } catch (error) {
              operation.reject(error)
            }
          }
          if (!successful.length) return
          next.history = next.history.slice(0, 500)
          const removed = new Set()
          const additions = [...changed].filter(
            (key) =>
              !Object.prototype.hasOwnProperty.call(previous.progress, key)
          )
          if (progressCounts.get(id) + additions.length > 5000) {
            const keys = [...Object.keys(previous.progress), ...additions]
            keys.sort(
              (a, b) => next.progress[b].updatedAt - next.progress[a].updatedAt
            )
            keys.slice(5000).forEach((key) => removed.add(key))
          }
          await persist(
            id,
            next,
            previous,
            changed,
            removed,
            successful.some((operation) => operation.metadata)
          )
          successful.forEach((operation) =>
            operation.resolve(operation.result || next)
          )
        } catch (error) {
          operations.forEach((operation) => operation.reject(error))
        }
      })
    queues.set(
      id,
      drain.catch(() => {})
    )
  }
  return new Promise((resolve, reject) =>
    batch.push({ fn, metadata, resolve, reject })
  )
}

function gallery(input) {
  if (
    !input ||
    !/^\d+$/.test(String(input.gid)) ||
    !/^[a-z0-9]{6,80}$/i.test(String(input.token))
  )
    throw Object.assign(new Error('无效的历史记录'), { status: 400 })
  const output = {}
  for (const key of [
    'gid',
    'token',
    'title',
    'title_jpn',
    'category',
    'thumb',
    'uploader',
    'filecount',
    'filesize',
    'rating',
    'language',
    'url',
    'path',
    'rating_count',
    'favcount',
    'favoritelink',
  ])
    output[key] = String(input[key] || '').slice(
      0,
      key === 'title' || key === 'title_jpn' || key === 'thumb' || key === 'url'
        ? 2048
        : 256
    )
  output.posted = Number(input.posted) || 0
  output.expunged = Boolean(input.expunged)
  output.tags = Array.isArray(input.tags)
    ? input.tags.slice(0, 100).map((tag) => ({
        tagName: String(tag.tagName || '').slice(0, 160),
        namespace: String(tag.namespace || '').slice(0, 80),
        watched: Boolean(tag.watched),
      }))
    : []
  return output
}
function validPage(key, page) {
  if (
    !/^\/\d+\/[a-z0-9]{6,80}\/read$/i.test(key) ||
    !Number.isSafeInteger(page) ||
    page < 0 ||
    page > 1000000
  )
    throw Object.assign(new Error('无效的阅读页码'), { status: 400 })
}
async function getHistory(id) {
  await (queues.get(id) || Promise.resolve())
  return load(id)
}
function visit(id, input) {
  const record = gallery(input)
  return change(id, (next) => {
    next.history = [
      record,
      ...next.history.filter((item) => item.gid !== record.gid),
    ]
    return { error: false }
  })
}
function progress(id, input) {
  validPage(input.key, input.page)
  return change(
    id,
    (next, changed) => {
      const previous = next.progress[input.key] || { revision: 0 }
      if (input.expectedRevision !== previous.revision)
        throw Object.assign(new Error('其他设备已更新阅读进度'), {
          status: 409,
          current: next.progress[input.key],
        })
      const saved = {
        page: input.page,
        revision: previous.revision + 1,
        updatedAt: Date.now(),
      }
      next.progress[input.key] = saved
      changed.add(input.key)
      return saved
    },
    false
  )
}
function importHistory(id, input) {
  if (
    !Array.isArray(input.history) ||
    input.history.length > 10 ||
    !input.progress ||
    typeof input.progress !== 'object' ||
    Array.isArray(input.progress) ||
    Object.keys(input.progress).length > 50
  )
    throw Object.assign(new Error('迁移数据过多'), { status: 400 })
  const records = input.history.map(gallery)
  Object.entries(input.progress).forEach(([key, page]) => validPage(key, page))
  return change(id, (next, changed) => {
    const ids = new Set(next.history.map((item) => item.gid))
    records.forEach((record) => {
      if (!ids.has(record.gid)) {
        next.history.push(record)
        ids.add(record.gid)
      }
    })
    Object.entries(input.progress).forEach(([key, page]) => {
      if (!next.progress[key]) {
        next.progress[key] = { page, revision: 1, updatedAt: Date.now() }
        changed.add(key)
      }
    })
  })
}
async function deleteProfileData(id) {
  await (queues.get(id) || Promise.resolve())
  storage.open().transaction(() => {
    storage.remove('history', id)
    storage.removeCollection('progress:' + id)
  })()
  cache.delete(id)
  progressCounts.delete(id)
  queues.delete(id)
}
function queryText(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 2000)
    throw Object.assign(new Error('检索词需要为 1–2000 个字符'), {
      status: 400,
    })
  return value.trim()
}
async function getSearches(id) {
  const value = await getHistory(id)
  return { searches: value.searches || [] }
}
function saveSearch(id, query) {
  query = queryText(query)
  return change(id, (next) => {
    next.searches = [
      query,
      ...next.searches.filter((item) => item !== query),
    ].slice(0, 100)
    return { searches: next.searches }
  })
}
function removeSearch(id, query) {
  query = queryText(query)
  return change(id, (next) => {
    next.searches = next.searches.filter((item) => item !== query)
    return { searches: next.searches }
  })
}
function importSearches(id, queries) {
  if (!Array.isArray(queries) || queries.length > 100)
    throw Object.assign(new Error('无效的检索记录'), { status: 400 })
  const values = queries.map(queryText)
  return change(id, (next) => {
    next.searches = [...new Set([...next.searches, ...values])].slice(0, 100)
    return { searches: next.searches }
  })
}
async function getTags(id) {
  const value = await getHistory(id)
  return { tags: value.tags || [] }
}
function saveTag(id, tag) {
  tag = queryText(tag)
  return change(id, (next) => {
    next.tags = [tag, ...next.tags.filter((item) => item !== tag)].slice(0, 100)
    return { tags: next.tags }
  })
}
function removeTag(id, tag) {
  tag = queryText(tag)
  return change(id, (next) => {
    next.tags = next.tags.filter((item) => item !== tag)
    return { tags: next.tags }
  })
}
module.exports = {
  removeTag,
  getTags,
  saveTag,
  getSearches,
  saveSearch,
  removeSearch,
  importSearches,
  getHistory,
  visit,
  progress,
  importHistory,
  deleteProfileData,
}
