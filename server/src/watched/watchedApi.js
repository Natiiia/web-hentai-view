const { upstreamFilterParams } = require('../filters/filterResults')
const axios = require('../axios')
const { watchedURL, configURL } = require('../config/api')
const JSDOM = require('jsdom').JSDOM
const { parseGalleryList } = require('../gallery/galleryParser')
const { GalleryMode } = require('../constant')
const cache = require('../cache')
const { getCookieString, parseCookieToJSON } = require('../utils/cookies')

async function getWatchedSession(cookies) {
  const key = `watched-session ${cookies}`
  let sessionCookies = cache.get(key)
  if (!sessionCookies) {
    // Account cookies alone can make /watched report that no tags are watched.
    // Loading user settings establishes the upstream session (the sk cookie).
    const response = await axios.get(configURL, {
      headers: { Cookie: cookies },
      timeout: 15000,
    })
    sessionCookies = {
      ...parseCookieToJSON(cookies.split(';').filter((part) => part.trim())),
      ...parseCookieToJSON(response.headers && response.headers['set-cookie']),
    }
    cache.set(key, sessionCookies, 300)
  }
  return getCookieString(sessionCookies)
}

async function getWatched({ next, filters }, cookies, request = {}) {
  const sessionCookies = await getWatchedSession(cookies)
  const res = await axios.get(`${watchedURL}`, {
    params: { next, inline_set: 'dm_l', ...upstreamFilterParams(filters) },
    timeout: 12000,
    headers: { Cookie: sessionCookies },
    ...request,
  })

  const dom = new JSDOM(res.data)
  const document = dom.window.document
  try {
    if (document.body.innerHTML.includes('No hits found')) {
      return { list: [], total: 0, next: null, nexturl: null }
    }

    return parseGalleryList(document, GalleryMode.Watched)
  } finally {
    dom.window.close()
  }
}

module.exports = { getWatched }
