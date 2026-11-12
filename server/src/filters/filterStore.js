const storage = require('../storage/database')
const categories = require('../../../shared/gallery-categories.json')
let users = Object.create(null)
let initialized
let writes = Promise.resolve()

function initialize() {
  if (!initialized)
    initialized = Promise.resolve().then(() => {
      users = storage.collection('filters')
    })
  return initialized
}

function accountId(req) {
  const id = String(req.cookies.ipb_member_id || '')
  if (!/^\d+$/.test(id)) {
    const error = new Error('No login')
    error.status = 401
    throw error
  }
  return id
}

function storageId(req) {
  const profile = req.viewerProfile
  if (!profile) throw Object.assign(new Error('请选择使用者'), { status: 409 })
  return `${accountId(req)}:person:${profile.id}`
}
async function requestFilters(req) {
  return getFilters(
    storageId(req),
    req.viewerProfile.inheritsLegacy ? accountId(req) : undefined
  )
}
function normalize(input) {
  const { minRating, maxRating } = input || {}
  if (
    ![minRating, maxRating].every(
      (value) =>
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= 0 &&
        value <= 5 &&
        Number.isInteger(value * 2)
    ) ||
    minRating > maxRating
  ) {
    const error = new Error(
      'Ratings must be between 0 and 5 in steps of 0.5, with minimum no greater than maximum'
    )
    error.status = 400
    throw error
  }
  if (
    !Array.isArray(input.categories) ||
    input.categories.length > categories.length ||
    input.categories.some(
      (id) => !categories.some((category) => category.id === id)
    )
  ) {
    const error = new Error('Invalid gallery categories')
    error.status = 400
    throw error
  }
  return {
    minRating,
    maxRating,
    categories: categories
      .filter((category) => input.categories.includes(category.id))
      .map((category) => category.id),
  }
}

function current(id) {
  const saved = users[id]
  return {
    accountId: id.split(':person:')[0],
    profileId: id.split(':person:')[1] || '',
    minRating: 0,
    maxRating: 5,
    categories: categories.map((category) => category.id),
    revision: 0,
    updatedAt: null,
    ...saved,
  }
}

async function getFilters(id, legacyId) {
  await initialize()
  if (!users[id] && legacyId && users[legacyId])
    users[id] = { ...users[legacyId] }
  return current(id)
}

function saveFilters(id, input, expectedRevision) {
  const filters = normalize(input)
  const operation = writes.then(async () => {
    await initialize()
    const previous = current(id)
    if (
      !Number.isSafeInteger(expectedRevision) ||
      expectedRevision !== previous.revision
    ) {
      const error = new Error(
        'Filter settings changed on another device. Review the latest settings before saving.'
      )
      error.status = 409
      error.code = 'FILTER_CHANGED'
      error.settings = previous
      throw error
    }
    const settings = {
      ...filters,
      revision: previous.revision + 1,
      updatedAt: new Date().toISOString(),
    }
    const nextUsers = { ...users, [id]: settings }
    storage.replace('filters', nextUsers)
    users = nextUsers
    return current(id)
  })
  writes = operation.then(
    () => {},
    () => {}
  )
  return operation
}

async function filtersForRequest(req, res) {
  const settings = await requestFilters(req)
  if (
    req.query.filterRevision !== undefined &&
    String(settings.revision) !== String(req.query.filterRevision)
  ) {
    res.status(409).json({
      error: true,
      code: 'FILTER_CHANGED',
      settings,
      message: 'Filter settings changed on another device',
    })
    return null
  }
  return settings
}

function deleteProfileData(profileId) {
  const operation = writes.then(async () => {
    await initialize()
    const next = { ...users }
    Object.keys(next)
      .filter((key) => key.endsWith(':person:' + profileId))
      .forEach((key) => delete next[key])
    storage.replace('filters', next)
    users = next
  })
  writes = operation.catch(() => {})
  return operation
}
module.exports = {
  accountId,
  storageId,
  requestFilters,
  getFilters,
  saveFilters,
  filtersForRequest,
  deleteProfileData,
}
