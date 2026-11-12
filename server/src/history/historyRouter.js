const express = require('express')
const store = require('./historyStore')
const router = express.Router()
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.use(require('../profiles/profileStore').requireProfile)
function handle(operation) {
  return async (req, res) => {
    try {
      res.json(await operation(req.viewerProfile.id, req.body))
    } catch (error) {
      res.status(error.status || 500).json({
        error: true,
        code: error.code,
        current: error.current,
        message: error.status ? error.message : '阅读记录保存失败',
      })
    }
  }
}
router.get(
  '/',
  handle((id) => store.getHistory(id))
)
router.post(
  '/visit',
  handle((id, input) => store.visit(id, input.record))
)
router.put(
  '/progress',
  handle((id, input) => store.progress(id, input))
)
router.post(
  '/import',
  handle((id, input) => store.importHistory(id, input))
)
router.get(
  '/searches',
  handle((id) => store.getSearches(id))
)
router.post(
  '/searches',
  handle((id, input) => store.saveSearch(id, input.query))
)
router.delete(
  '/searches',
  handle((id, input) => store.removeSearch(id, input.query))
)
router.post(
  '/searches/import',
  handle((id, input) => store.importSearches(id, input.queries))
)
router.get(
  '/tags',
  handle((id) => store.getTags(id))
)
router.post(
  '/tags',
  handle((id, input) => store.saveTag(id, input.tag))
)
router.delete(
  '/tags',
  handle((id, input) => store.removeTag(id, input.tag))
)
module.exports = router
