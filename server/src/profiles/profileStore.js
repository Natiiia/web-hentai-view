const storage = require('../storage/database')
const crypto = require('crypto')
let data
let loading
let writes = Promise.resolve()
async function initialize() {
  if (!loading)
    loading = Promise.resolve().then(() => {
      data = storage.get('settings', 'profiles', {
        initialized: false,
        profiles: [],
      })
    })
  await loading
}
async function persist(next) {
  storage.put('settings', 'profiles', next)
  data = next
}
async function listProfiles() {
  await initialize()
  return data.profiles
}
function change(operation) {
  const result = writes.then(async () => {
    await initialize()
    return operation()
  })
  writes = result.catch(() => {})
  return result
}
function addProfile(name) {
  return change(async () => {
    name = typeof name === 'string' ? name.trim() : ''
    if (!name || name.length > 40)
      throw Object.assign(new Error('名字需要为 1–40 个字符'), { status: 400 })
    if (data.profiles.some((profile) => profile.name === name))
      throw Object.assign(new Error('这个名字已经存在'), { status: 409 })
    if (data.profiles.length >= 50)
      throw Object.assign(new Error('最多添加 50 位使用者'), { status: 400 })
    const profile = {
      id: crypto.randomUUID(),
      name,
      inheritsLegacy: !data.initialized,
    }
    await persist({ initialized: true, profiles: [...data.profiles, profile] })
    return profile
  })
}
function deleteProfile(id) {
  return change(async () => {
    if (!data.profiles.some((profile) => profile.id === id))
      throw Object.assign(new Error('使用者不存在'), { status: 404 })
    await persist({
      ...data,
      profiles: data.profiles.filter((profile) => profile.id !== id),
    })
  })
}
const THEME_MODES = new Set(['auto', 'light', 'dark', 'mono-light', 'mono-dark'])
function setThemeMode(id, themeMode) {
  return change(async () => {
    if (!THEME_MODES.has(themeMode))
      throw Object.assign(new Error('无效的主题模式'), { status: 400 })
    const profile = data.profiles.find((item) => item.id === id)
    if (!profile)
      throw Object.assign(new Error('使用者不存在'), { status: 404 })
    const updated = { ...profile, themeMode }
    await persist({ ...data, profiles: data.profiles.map((item) => item.id === id ? updated : item) })
    return updated
  })
}
async function requireProfile(req, res, next) {
  const id = req.get('X-Viewer-Profile')
  const profile = (await listProfiles()).find((item) => item.id === id)
  if (!profile)
    return res
      .status(409)
      .json({ error: true, code: 'PROFILE_REQUIRED', message: '请选择使用者' })
  req.viewerProfile = profile
  next()
}
module.exports = { listProfiles, addProfile, deleteProfile, requireProfile, setThemeMode }
