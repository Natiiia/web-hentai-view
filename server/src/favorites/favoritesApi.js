const { upstreamFilterParams } = require('../filters/filterResults')
const axios = require('../axios')
const { favoritesURL, favoritesApiURL } = require('../config/api')
const JSDOM = require('jsdom').JSDOM
const { parseGalleryList } = require('../gallery/galleryParser')
const { parseFavoritesSettingInfo } = require('./favoritesPaeser')
const qs = require('qs')
const { GalleryMode } = require('../constant')
// Keep compact HTML for the parser while using inline_set for favorite-time order.
// This is request-local; the user's stored cookies/settings are not rewritten.
function compactFavoritesCookie(cookies) {
  const parts = String(cookies || '').split(';').map(part => part.trim()).filter(Boolean)
  const index = parts.findIndex(part => part.startsWith('uconfig='))
  let config = index >= 0 ? parts[index].slice('uconfig='.length) : ''
  try { config = decodeURIComponent(config) } catch (_) {}
  config = config.split(':').filter(value => value && !value.startsWith('dm_') && !value.startsWith('fs_')).concat(['dm_l', 'fs_f']).join(':')
  const value = 'uconfig=' + encodeURIComponent(config)
  if (index >= 0) parts[index] = value
  else parts.push(value)
  return parts.join('; ')
}
async function getFavorites({ next, favcat, filters }, cookies, request = {}) {
  const res = await axios.get(favoritesURL, {
    params: {
      next,
      favcat,
      inline_set: 'fs_f',
      ...upstreamFilterParams(filters),
    },
    timeout: 12000,
    headers: { Cookie: compactFavoritesCookie(cookies) },
    ...request,
  })
  const dom = new JSDOM(res.data)
  const document = dom.window.document
  try {
    if (document.body.innerHTML.includes('No hits found')) {
      return { list: [], total: 0, next: null, nexturl: null }
    }
    return parseGalleryList(document, GalleryMode.Favorites)
  } finally {
    dom.window.close()
  }
}

async function getFavoritesInfo(cookies) {
  const res = await axios.get(favoritesURL, { headers: { Cookie: cookies } })
  const document = new JSDOM(res.data).window.document
  return await parseFavoritesSettingInfo(document)
}

async function updateFavorite({ gid, token, favcat }, cookies) {
  await axios({
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookies,
    },
    method: 'POST',
    url: favoritesApiURL,
    params: { gid, t: token, act: 'addfav' },
    data: qs.stringify({
      favcat,
      favnote: '',
      update: 1,
    }),
  })
}

module.exports = { getFavorites, getFavoritesInfo, updateFavorite }
