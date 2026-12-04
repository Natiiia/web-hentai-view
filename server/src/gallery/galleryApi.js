const { upstreamFilterParams } = require('../filters/filterResults')
const axios = require('../axios')
const { baseApiURL, baseURL, gallerytorrentsURL } = require('../config/api')
const {
  parseGalleryList,
  parseDetailPageCommentList,
  parseDetailPageList,
  parseDetailPageTagList,
  parseBigImg,
  parseDetailPageInfo,
  parseTorrentList,
} = require('./galleryParser')
const JSDOM = require('jsdom').JSDOM
const dayjs = require('dayjs')
const filesize = require('filesize')
const translated = require('../utils/translated')
const { chunk } = require('lodash')
const { GalleryMode } = require('../constant')
async function gdata(gidlist, cookies) {
  if (gidlist.length === 0) return []
  const taskList = []
  chunk(gidlist, 25).forEach((gidlist) =>
    taskList.push(
      axios.post(
        baseApiURL,
        {
          method: 'gdata',
          gidlist,
        },
        {
          headers: {
            Cookie: cookies,
          },
        }
      )
    )
  )

  const res = (await Promise.all(taskList))
    .map((res) => {
      res.data.gmetadata.forEach((o) => {
        if (o.error)
          throw new Error('[404]Key missing, or incorrect key provided.')
        o.time = dayjs(+o.posted * 1000).format('YYYY-MM-DD HH:mm')
        o.title_jpn = o.title_jpn || o.title
        o.category = o.category.replace(/\s/, '_')
        o.filesize = filesize(+o.filesize)
        o.url = `${baseURL}/g/${o.gid}/${o.token}`
        o.path = `/${o.gid}/${o.token}`
        o.torrents.forEach((v) => {
          v.fsize = filesize(v.fsize)
          v.tsize = filesize(v.tsize)
          v.added = dayjs(+v.added * 1000).format('YYYY-MM-DD HH:mm')
        })
      })
      return res.data.gmetadata
    })
    .reduce((prev, next) => [...prev, ...next], [])

  return res
}

async function galleryList({ next, f_search, filters }, cookies, request = {}) {
  const res = await axios.get(`${baseURL}`, {
    headers: {
      Cookie: cookies,
    },
    params: {
      next,
      f_search,
      inline_set: 'dm_l',
      ...upstreamFilterParams(filters),
    },
    timeout: 12000,
    maxRedirects: 2,
    ...request,
  })
  const dom = new JSDOM(res.data)
  const document = dom.window.document
  try {
    if (document.body.innerHTML === '') {
      throw new Error('[sad panda] no login!')
    }
    if (document.body.innerHTML.includes('No hits found')) {
      return { list: [], total: 0, next: null, nexturl: null }
    }
    return parseGalleryList(document, GalleryMode.FrontPage)
  } finally {
    dom.window.close()
  }
}

async function galleryDetail({ gid, token }, cookies, request = {}) {
  let list = { list: [], total: 0 }
  let commentList = []
  let tagList = []
  let info = {}

  const res = await axios.get(`${baseURL}/g/${gid}/${token}?inline_set=ts_l`, {
    headers: { Cookie: cookies },
    maxRedirects: 2,
    timeout: 20000,
    ...request,
  })
  const dom = new JSDOM(res.data)
  const document = dom.window.document
  try {
    if (document.body.textContent === 'Key missing, or incorrect key provided.')
      throw new Error('[404]Key missing, or incorrect key provided.')
    list = parseDetailPageList(document)
    commentList = parseDetailPageCommentList(document)
    tagList = parseDetailPageTagList(document)
    info = parseDetailPageInfo(document, res.data)

    return { list, commentList, tagList, info }
  } finally {
    dom.window.close()
  }
}
async function galleryDetailPage({ gid, token, p }, cookies, request = {}) {
  const res = await axios.get(
    `${baseURL}/g/${gid}/${token}?p=${p}&inline_set=ts_l`,
    {
      headers: { Cookie: cookies },
      timeout: 20000,
      ...request,
    }
  )
  const dom = new JSDOM(res.data)
  try {
    return parseDetailPageList(dom.window.document)
  } finally {
    dom.window.close()
  }
}
async function loadImg(url, cookies, request = {}, retry = true) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await axios.get(url, {
        headers: { Cookie: cookies },
        timeout: 15000,
        ...request,
      })
      const dom = new JSDOM(response.data)
      try {
        return parseBigImg(dom.window.document)
      } finally {
        dom.window.close()
      }
    } catch (error) {
      if (
        !retry || attempt ||
        error.response ||
        error.__CANCEL__ ||
        request.cancelToken?.reason
      )
        throw error
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
}

async function gallerytorrentsList({ gid, token }, cookies) {
  const res = await axios.get(`${gallerytorrentsURL}?gid=${gid}&t=${token}`, {
    headers: { Cookie: cookies },
    timeout: 15000,
  })
  const dom = new JSDOM(res.data)
  try {
    return parseTorrentList(dom.window.document)
  } finally {
    dom.window.close()
  }
}

module.exports = {
  gdata,
  galleryList,
  galleryDetail,
  loadImg,
  galleryDetailPage,
  gallerytorrentsList,
}
