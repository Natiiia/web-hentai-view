const storage = require('../storage/database')
const crypto = require('crypto')
const fail = message => Object.assign(new Error(message), { status: 400 })
function normalize(input) {
  const name = String(input.name || '').trim()
  if (!name || name.length > 80) throw fail('名称需要为 1–80 个字符')
  let url
  try { url = new URL(String(input.url || '').trim()) } catch (_) { throw fail('请填写有效的代理地址') }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.search || url.hash || !['', '/'].includes(url.pathname)) throw fail('代理地址仅支持 HTTP / HTTPS 主机和端口')
  if (String(input.username || '').length > 1024 || String(input.password || '').length > 1024) throw fail('认证信息过长')
  if (input.username) url.username = input.username
  if (input.password) url.password = input.password
  return { id: crypto.randomBytes(16).toString('hex'), name, url: url.toString() }
}
function load() {
  let value = storage.get('settings', 'proxies')
  if (value) return value
  value = { entries: [], active: null }
  if (process.env.EHV_PROXY_URL) {
    const entry = normalize({ name: '原有代理', url: process.env.EHV_PROXY_URL })
    value.entries.push(entry)
    value.active = entry.id
  }
  storage.put('settings', 'proxies', value)
  return value
}
function list() {
  const value = load()
  return { active: value.active, entries: value.entries.map(entry => {
    const url = new URL(entry.url)
    const authenticated = Boolean(url.username || url.password)
    url.username = ''; url.password = ''
    return { id: entry.id, name: entry.name, url: url.toString(), authenticated }
  }) }
}
function add(input) {
  const value = load()
  if (value.entries.length >= 50) throw fail('最多保存 50 个代理')
  value.entries.push(normalize(input))
  storage.put('settings', 'proxies', value)
}
function select(id) {
  const value = load()
  if (id !== null && !value.entries.some(entry => entry.id === id)) throw fail('代理不存在')
  value.active = id
  storage.put('settings', 'proxies', value)
}
function remove(id) {
  const value = load()
  if (!value.entries.some(entry => entry.id === id)) throw fail('代理不存在')
  value.entries = value.entries.filter(entry => entry.id !== id)
  if (value.active === id) value.active = null
  storage.put('settings', 'proxies', value)
}
function currentURL() {
  const value = load()
  return value.entries.find(entry => entry.id === value.active)?.url || ''
}
module.exports = { list, add, select, remove, currentURL }
