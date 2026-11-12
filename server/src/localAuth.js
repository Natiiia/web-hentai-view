const storage = require('./storage/database')
const names = ['ipb_member_id', 'ipb_pass_hash', 'igneous']
let current
let initialized = false
let writes = Promise.resolve()
function normalize(config, previous) {
  const id = String(config.ipb_member_id || '').trim()
  const hash =
    String(config.ipb_pass_hash || '').trim() ||
    (previous && previous.ipb_member_id === id ? previous.ipb_pass_hash : '')
  const igneous =
    String(config.igneous || '').trim() ||
    (config.keepIgneous === true && previous && previous.ipb_member_id === id
      ? previous.igneous || ''
      : '')
  if (
    !/^\d+$/.test(id) ||
    !/^[A-Za-z0-9._%~-]{1,1024}$/.test(hash) ||
    (igneous && !/^[A-Za-z0-9._%~-]{1,1024}$/.test(igneous))
  ) {
    throw Object.assign(
      new Error('请填写有效的 ipb_member_id 和 ipb_pass_hash，igneous 可留空'),
      { status: 400 }
    )
  }
  return {
    ipb_member_id: id,
    ipb_pass_hash: hash,
    ...(igneous ? { igneous } : {}),
  }
}
function loadLocalCookies() {
  const value = storage.get('settings', 'cookies')
  return value ? normalize(value) : null
}
function getLocalCookies() {
  if (!initialized) {
    current = loadLocalCookies()
    initialized = true
  }
  return current
}
function cookieStatus() {
  const cookies = getLocalCookies()
  return {
    configured: !!cookies,
    ipb_member_id: cookies?.ipb_member_id || '',
    hasIgneous: !!cookies?.igneous,
  }
}
function saveLocalCookies(input) {
  const operation = writes.then(async () => {
    const cookies = normalize(input, getLocalCookies())
    storage.put('settings', 'cookies', cookies)
    current = cookies
    initialized = true
    return cookieStatus()
  })
  writes = operation.catch(() => {})
  return operation
}
function createLocalAuth(override) {
  // Read once at startup; successful saves replace this shared in-memory value.
  if (override === undefined) getLocalCookies()
  return (req, res, next) => {
    const cookies = override === undefined ? getLocalCookies() : override
    if (!cookies) return next()
    const signin = req.path.match(
      /^(\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?)signin\/?$/i
    )
    if (signin) return res.redirect('/ehentaiview' + signin[1])
    if (req.path.startsWith('/api/')) {
      req.cookies = { ...req.cookies }
      names.forEach((name) => delete req.cookies[name])
      Object.assign(req.cookies, cookies)
    }
    next()
  }
}
module.exports = {
  getLocalCookies,
  loadLocalCookies,
  createLocalAuth,
  cookieStatus,
  saveLocalCookies,
}
