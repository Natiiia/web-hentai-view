const express = require('express')
const { storageId, requestFilters, saveFilters } = require('./filterStore')
const router = express.Router()
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.get('/', async (req, res) => {
  res.json({ error: false, settings: await requestFilters(req) })
})
router.put('/', async (req, res) => {
  try {
    await requestFilters(req)
    const settings = await saveFilters(
      storageId(req),
      req.body,
      req.body.expectedRevision
    )
    res.json({ error: false, settings })
  } catch (error) {
    res.status(error.status || 500).json({
      error: true,
      code: error.code,
      settings: error.settings,
      message: error.status ? error.message : 'Could not save filter settings',
    })
  }
})
module.exports = router
