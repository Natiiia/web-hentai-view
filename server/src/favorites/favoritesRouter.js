const { filtersForRequest } = require('../filters/filterStore')
const { filteredPage } = require('../filters/filterResults')
const { getRequestCursor } = require('../utils/pagination')
const express = require('express')
const { getCookieString } = require('../utils/cookies')
const {
  getFavorites,
  getFavoritesInfo,
  updateFavorite,
} = require('./favoritesApi')
const sharedRequest = require('../utils/sharedRequest')
const router = express.Router()

router.get('/', async (req, res) => {
  const filters = await filtersForRequest(req, res)
  if (!filters) return
  const next = getRequestCursor(req.query)
  const favcat = req.query.favcat || 'all'
  const cacheKey =
    `[g${req.cookies.ipb_member_id}] favorites ` +
    JSON.stringify({
      next,
      sort: 'favorited-desc-v1',
      profileId: filters.profileId,
      filterRevision: filters.revision,
      favcat,
      cookie: getCookieString(req.cookies),
    })
  const content = await sharedRequest(req, res, cacheKey, 600, (cancelToken) =>
    filteredPage(
      (cursor) =>
        getFavorites(
          { next: cursor, favcat, filters },
          getCookieString(req.cookies),
          { cancelToken }
        ),
      filters,
      next
    )
  )
  if (res.destroyed) return
  res.json({ error: false, ...content })
})

router.get('/info', async (req, res) => {
  const list = await getFavoritesInfo(getCookieString(req.cookies))
  res.json({ error: false, list })
})

router.put('/add/:gid/:token', async (req, res) => {
  const { gid, token } = req.params
  const { favcat } = req.query
  await updateFavorite({ gid, token, favcat }, getCookieString(req.cookies))
  res.json({ error: false, message: 'success' })
})

module.exports = router
