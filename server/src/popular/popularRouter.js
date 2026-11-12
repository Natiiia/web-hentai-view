const { filtersForRequest } = require('../filters/filterStore')
const { matchesFilters } = require('../filters/filterResults')
const express = require('express')
const { getCookieString } = require('../utils/cookies')
const { getPopular } = require('./popluarApi')
const sharedRequest = require('../utils/sharedRequest')
const router = express.Router()

router.get('/', async (req, res) => {
  const filters = await filtersForRequest(req, res)
  if (!filters) return
  const cacheKey = `[g${req.cookies.ipb_member_id}] popular`
  const content = await sharedRequest(req, res, cacheKey, 600, (cancelToken) =>
    getPopular(getCookieString(req.cookies), { cancelToken })
  )
  if (res.destroyed) return
  const list = content.filter((record) => matchesFilters(record, filters))
  res.json({
    error: false,
    list,
    total: list.length,
    next: null,
    filterRevision: filters.revision,
  })
})

module.exports = router
