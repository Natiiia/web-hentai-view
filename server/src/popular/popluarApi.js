const axios = require('../axios')
const { popularURL } = require('../config/api')
const JSDOM = require('jsdom').JSDOM
const { parseGalleryList } = require('../gallery/galleryParser')
const { GalleryMode } = require('../constant')
async function getPopular(cookies, request = {}) {
  const res = await axios.get(popularURL, {
    params: { inline_set: 'dm_l' },
    headers: { Cookie: cookies },
    timeout: 12000,
    ...request,
  })

  const dom = new JSDOM(res.data)
  try {
    return parseGalleryList(dom.window.document, GalleryMode.Popular).list
  } finally {
    dom.window.close()
  }
}

module.exports = { getPopular }
