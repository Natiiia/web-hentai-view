const { filtersForRequest } = require('../filters/filterStore')
const { filteredPage } = require('../filters/filterResults')
const { getRequestCursor } = require('../utils/pagination')
const express = require('express')
const axios = require('../axios')
const {
  galleryList,
  galleryDetail,
  loadImg,
  galleryDetailPage,
  gallerytorrentsList,
} = require('./galleryApi')
const { getCookieString } = require('../utils/cookies')
const cache = require('../cache')
const router = express.Router()
const sharedRequest = require('../utils/sharedRequest')
const Axios = require('axios')

router.get('/', async (req, res) => {
  const filters = await filtersForRequest(req, res)
  if (!filters) return
  const next = getRequestCursor(req.query)
  const f_search = req.query.f_search || ''

  const cacheKey =
    `[g${req.cookies.ipb_member_id}]` +
    JSON.stringify({
      next,
      profileId: filters.profileId,
      filterRevision: filters.revision,
      f_search,
      cookie: getCookieString(req.cookies),
    })

  const content = await sharedRequest(req, res, cacheKey, 180, (cancelToken) =>
    filteredPage(
      (cursor) =>
        galleryList(
          { next: cursor, f_search, filters },
          getCookieString(req.cookies),
          { cancelToken }
        ),
      filters,
      next
    )
  )
  if (res.destroyed) return

  res.json(content)
})

router.get('/:gid/:token', async (req, res) => {
  const { gid, token } = req.params

  const cookie = getCookieString(req.cookies)
  const key = `detail:${gid}/${token}:${cookie}`
  const content = await sharedRequest(req, res, key, 60, (cancelToken) =>
    galleryDetail({ gid, token }, cookie, { cancelToken })
  )
  if (res.destroyed) return

  // 为read页面缓存下数据
  const cacheKey = `pages:${gid}/${token}/0:${cookie}`
  cache.set(cacheKey, content.list)
  res.json({ ...content, list: content.list.list })
})
router.get('/:gid/:token/torrent', async (req, res) => {
  const { gid, token } = req.params

  const content = await gallerytorrentsList(
    { gid, token },
    getCookieString(req.cookies)
  )

  res.json({ error: false, list: content })
})
router.get('/:gid/:token/:p', async (req, res) => {
  const { gid, token, p } = req.params
  // Detail previews need upstream sprite metadata, not local-reader page URLs.
  const local =
    req.query.preview === '1'
      ? null
      : await require('../downloads/jobs').localPages(
          req.cookies.ipb_member_id,
          gid,
          token,
          Number(p)
        )
  if (local) return res.json({ error: false, ...local })
  if (req.query.local === '1')
    return res
      .status(404)
      .json({ error: true, message: '本地作品尚未下载完成或文件不存在' })
  const cookie = getCookieString(req.cookies)
  const cacheKey = `pages:${gid}/${token}/${p}:${cookie}`
  const content = await sharedRequest(req, res, cacheKey, 600, (cancelToken) =>
    galleryDetailPage({ gid, token, p }, cookie, { cancelToken })
  )
  if (res.destroyed) return

  res.json({ error: false, list: content.list, total: content.total })
})

router.get('/loadImg', async (req, res) => {
  const { url } = req.query
  const local = await require('../downloads/jobs').localImage(
    req.cookies.ipb_member_id,
    url
  )
  if (local) return res.json({ error: false, url: local, retryURL: '' })
  const cookie = getCookieString(req.cookies)
  let content
  try {
    content = await sharedRequest(
      req,
      res,
      `image:${url}:${cookie}`,
      120,
      (cancelToken) => loadImg(url, cookie, { cancelToken })
    )
  } catch (error) {
    if (!res.destroyed) return res.json({ error: true })
    return
  }
  if (res.destroyed) return

  res.json({ error: false, url: content.url, retryURL: content.retryURL })
})

router.get('/proxy', async (req, res) => {
  const url = req.query.url
  const source = Axios.CancelToken.source()
  let stream
  const cancel = () => {
    source.cancel('Client disconnected')
    if (stream) stream.destroy()
  }
  res.once('close', cancel)
  try {
    const remote = new URL(url)
    if (
      !['http:', 'https:'].includes(remote.protocol) ||
      remote.username ||
      remote.password
    )
      return res.status(400).end()
    const response = await axios.get(remote.href, {
      headers: ['e-hentai.org', 'exhentai.org'].some(
        (host) =>
          remote.hostname === host || remote.hostname.endsWith('.' + host)
      )
        ? { Cookie: getCookieString(req.cookies) }
        : {},
      responseType: 'stream',
      timeout: 20000,
      cancelToken: source.token,
    })
    stream = response.data
    if (res.destroyed) {
      stream.destroy()
      return
    }
    Object.entries(response.headers).forEach(([key, value]) =>
      res.setHeader(key, value)
    )
    res.setHeader('cache-control', 'max-age=31536000, public, immutable')
    stream.once('error', () => {
      if (!res.destroyed) res.destroy()
    })
    res.once('finish', () => res.removeListener('close', cancel))
    stream.pipe(res)
  } catch (error) {
    if (!res.destroyed && !res.headersSent)
      res.status(502).send('Image upstream unavailable')
  }
})
module.exports = router
