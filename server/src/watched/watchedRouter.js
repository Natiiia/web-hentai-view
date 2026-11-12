const { filtersForRequest } = require('../filters/filterStore')
const { filteredPage } = require('../filters/filterResults')
const { getRequestCursor } = require('../utils/pagination')
const express = require('express')
const { getCookieString } = require('../utils/cookies')
const { getWatched } = require('./watchedApi')
const sharedRequest = require('../utils/sharedRequest')
const router = express.Router()

router.get('/', async (req, res) => {
  const filters = await filtersForRequest(req, res)
  if (!filters) return
  const next = getRequestCursor(req.query)
  const cacheKey =
    `[g${req.cookies.ipb_member_id}] watched ` +
    JSON.stringify({
      next,
      profileId: filters.profileId,
      filterRevision: filters.revision,
      cookie: getCookieString(req.cookies),
    })
  const content = await sharedRequest(req, res, cacheKey, 600, (cancelToken) =>
    filteredPage(
      (cursor) =>
        getWatched({ next: cursor, filters }, getCookieString(req.cookies), {
          cancelToken,
        }),
      filters,
      next
    )
  )
  if (res.destroyed) return
  res.json({ error: false, ...content })
})

module.exports = router
