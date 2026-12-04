const router = require('express').Router()
const store = require('./store')
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method !== 'GET' && req.headers.origin) {
    try { if (new URL(req.headers.origin).host !== req.get('host')) return res.status(403).json({ error: true, message: '请求来源不匹配' }) }
    catch (_) { return res.status(403).json({ error: true, message: '请求来源无效' }) }
  }
  next()
})
router.get('/', (req, res) => res.json({ error: false, ...store.list() }))
const change = operation => (req, res) => {
  try { operation(req); res.json({ error: false, ...store.list() }) }
  catch (error) { res.status(error.status || 500).json({ error: true, message: error.status ? error.message : '保存失败，请重试' }) }
}
router.post('/', change(req => store.add(req.body)))
router.put('/active', change(req => store.select(req.body.id)))
router.delete('/:id', change(req => store.remove(req.params.id)))
module.exports = router
