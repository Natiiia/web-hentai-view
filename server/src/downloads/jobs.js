const storage = require('../storage/database')
const pageStore = require('./pageStore')
const thumbnail = require('./thumbnail')
const coverRetry = new Map()
const fs = require('fs')
const fsp = fs.promises
const path = require('path')
const crypto = require('crypto')
const { Transform, pipeline } = require('stream')
const { promisify } = require('util')
const pump = promisify(pipeline)
const Axios = require('axios')
const upstream = require('../axios')
const {
  galleryDetail,
  galleryDetailPage,
  loadImg,
} = require('../gallery/galleryApi')
const { getLocalCookies } = require('../localAuth')
const { getCookieString } = require('../utils/cookies')
const root = path.resolve(process.env.DOWNLOAD_LIBRARY || '/app/library')
const taskStore = require('./taskStore')
const dirty = new Set()
const jobs = new Map()
const active = new Set()
const cancellations = new Map()
const removals = new Map()
let initialized
let timer
let coverTimer
let coverQueue = Promise.resolve()
const coverOperations = new Map()
let cursor = 0
let cooldownUntil = 0
let workerCandidates
let nextCoverCheck = 0
function invalidateWorkerCandidates() {
  workerCandidates = undefined
  nextCoverCheck = 0
}
function candidates() {
  if (workerCandidates) return workerCandidates
  const result = { deleting: [], pending: [], covers: [] }
  // Preserve Map insertion order and the existing cursor selection policy.
  for (const job of jobs.values()) {
    if (job.deleting) result.deleting.push(job)
    else {
      if (job.state === 'queued') {
        if (job.source !== 'upload' && !job.paused) result.pending.push(job)
      } else if (job.coverSource !== 'page1-v1') result.covers.push(job)
    }
  }
  workerCandidates = result
  return result
}
function dueCover(items) {
  const now = Date.now()
  if (now < nextCoverCheck) return null
  let next = Infinity
  for (const job of items) {
    if (active.has(job.key) || coverOperations.has(job.key)) continue
    const due = coverRetry.get(job.id) || 0
    if (due <= now) return job
    next = Math.min(next, due)
  }
  nextCoverCheck = next
  return null
}
const UID = Number(process.env.DOWNLOAD_UID || 1000)
const GID = Number(process.env.DOWNLOAD_GID || 1000)
function safePath(relative) {
  const filename = path.resolve(root, relative)
  if (!filename.startsWith(root + path.sep))
    throw new Error('文件路径不在书库目录内')
  return filename
}
async function regular(filename) {
  const relative = path.relative(root, filename)
  let current = root
  for (const part of relative.split(path.sep)) {
    current = path.join(current, part)
    if ((await fsp.lstat(current)).isSymbolicLink())
      throw new Error('下载路径包含符号链接')
  }
  return fsp.stat(filename)
}
async function saveIndex() {
  const changed = [...dirty].map((key) => jobs.get(key)).filter(Boolean)
  if (!changed.length) return
  taskStore.save(changed)
  for (const job of changed) dirty.delete(job.key)
}
function initialize() {
  if (!initialized)
    initialized = (async () => {
      for (const job of taskStore.all()) {
        if (job.paused && job.state !== 'done') {
          job.state = 'paused'
          dirty.add(job.key)
        } else if (job.state === 'running') {
          job.state = 'queued'
          dirty.add(job.key)
        }
        jobs.set(job.key, job)
        if (job.state === 'done') {
          await pageStore.compact(job.id)
          if (job.failed || job.retryRequested) {
            job.failed = 0
            delete job.retryRequested
            job.message = '全部图片已保存'
            dirty.add(job.key)
          }
        }
      }
      invalidateWorkerCandidates()
      await saveIndex()
    })()
  return initialized
}
const keyFor = (account, gid, token) => `${account}:${gid}/${token}`
function readable(job) {
  return !!job && !job.deleting && (job.state === 'done' ||
    (job.state === 'error' && job.total > 0 && job.completed + job.failed === job.total))
}
function publicJob(job) {
  if (!job) return null
  const {
    id,
    gid,
    token,
    title,
    state,
    total,
    completed,
    failed,
    rating,
    folder,
    message,
    createdAt,
    updatedAt,
  } = job
  return {
    id,
    gid,
    token,
    title,
    thumb:
      job.coverSource === 'page1-v1'
        ? `/ehentaiview/api/downloads/${gid}/${token}/cover?v=page1-v1`
        : '/ehentaiview/static/transparent.png',
    category: job.category || '',
    source: job.source === 'upload' ? 'upload' : 'download',
    state,
    total,
    completed,
    failed,
    rating,
    folder,
    message,
    createdAt,
    updatedAt,
    progress: total ? Math.min(100, (completed * 100) / total) : null,
    canRead: readable(job),
    canRetry: state === 'error' && job.source !== 'upload',
    canStart:
      ['paused', 'error'].includes(state) &&
      !active.has(job.key) &&
      !job.deleting &&
      job.source !== 'upload',
  }
}
function folderName(title, gid, token) {
  const suffix = ` [${gid}-${token}]`
  const clean =
    String(title || gid)
      .replace(/[\/\\<>:"|?*\x00-\x1f]/g, '_')
      .replace(/^\.+|[. ]+$/g, '')
      .trim() || gid
  let prefix = ''
  for (const char of clean) {
    if (Buffer.byteLength(prefix + char + suffix) > 230) break
    prefix += char
  }
  return prefix + suffix
}
async function update(job, patch, persist = true) {
  if (
    ['state', 'deleting', 'coverSource'].some(
      (key) =>
        Object.prototype.hasOwnProperty.call(patch, key) &&
        patch[key] !== job[key]
    )
  )
    invalidateWorkerCandidates()
  Object.assign(job, patch, { updatedAt: Date.now() })
  dirty.add(job.key)
  if (persist) await saveIndex()
}
function cookieFor(job) {
  const cookies = getLocalCookies()
  if (!cookies || cookies.ipb_member_id !== job.account)
    throw new Error('Cookie 账号已变化，请切回原账号后重试')
  return getCookieString(cookies)
}
async function ensureFolder(job) {
  if (!job.folder)
    await update(job, { folder: folderName(job.title, job.gid, job.token) })
  const directory = safePath(job.folder)
  try {
    await fsp.mkdir(directory, { mode: 0o775 })
    await fsp.chown(directory, UID, GID)
    storage.put('book-folders', job.id, {
      gid: job.gid,
      token: job.token,
      folder: job.folder,
    })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const stat = await regular(directory)
    if (!stat.isDirectory()) throw new Error('作品目录名称已被文件占用')
    const value = storage.get('book-folders', job.id)
    if (
      !value ||
      value.gid !== job.gid ||
      value.token !== job.token ||
      value.folder !== job.folder
    )
      throw new Error('作品目录已存在，未覆盖')
  }
  return directory
}
async function saveManifest(job, manifest) {
  await pageStore.save(job.id, manifest)
}
async function savePage(job, manifest, page) {
  manifest.seq = (manifest.seq || 0) + 1
  pageStore.page(job.id, manifest, page)
}
function mergeLinks(job, manifest, list) {
  const changed = []
  for (const item of list || []) {
    const url = new URL(item.url)
    const match = url.pathname.match(/^\/s\/[a-z0-9]+\/(\d+)-(\d+)\/?$/i)
    if (
      !['e-hentai.org', 'exhentai.org'].includes(url.hostname) ||
      !match ||
      match[1] !== job.gid
    )
      continue
    const number = Number(match[2])
    if (
      number >= 1 &&
      number <= manifest.pages.length &&
      manifest.pages[number - 1].url !== url.href
    ) {
      manifest.pages[number - 1].url = url.href
      changed.push(manifest.pages[number - 1])
    }
  }
  return changed
}
async function generateCover(job) {
  if (job.deleting || job.coverSource === 'page1-v1') return
  const page = pageStore.first(job.id)
  if (
    !page ||
    page.state !== 'done' ||
    !/^\d+\.(jpg|jpeg|png|gif|webp|avif|bmp|tif|tiff|jxl)$/i.test(page.file)
  )
    return
  const input = safePath(path.join(job.folder, page.file))
  const stat = await regular(input)
  if (!stat.isFile() || stat.size !== page.bytes)
    throw new Error('封面原图不完整')
  const name = '.ehentai-cover-page1-v1.jpg'
  const output = safePath(path.join(job.folder, name))
  const temp = safePath(
    path.join(
      job.folder,
      `.ehentai-cover-${crypto.randomBytes(8).toString('hex')}.tmp.jpg`
    )
  )
  try {
    const handle = await fsp.open(temp, 'wx', 0o664)
    await handle.close()
    await thumbnail(input, temp)
    if (job.deleting) return
    if (!(await regular(temp)).size) throw new Error('生成封面为空')
    try {
      await regular(output)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    await fsp.chown(temp, UID, GID)
    await fsp.rename(temp, output)
    await update(job, { cover: name, coverSource: 'page1-v1' })
    coverRetry.delete(job.id)
  } finally {
    await fsp.unlink(temp).catch((error) => {
      if (error.code !== 'ENOENT') throw error
    })
  }
}
function tryCover(job) {
  if (coverOperations.has(job.key)) return coverOperations.get(job.key)
  if (job.deleting || (coverRetry.get(job.id) || 0) > Date.now())
    return Promise.resolve()
  const operation = coverQueue
    .then(async () => {
      if (job.deleting) return
      try {
        await generateCover(job)
      } catch (error) {
        console.error('Local cover generation failed', job.id, error.message)
        coverRetry.set(job.id, Date.now() + 600000)
      }
    })
    .finally(() => {
      coverOperations.delete(job.key)
      nextCoverCheck = 0
    })
  coverOperations.set(job.key, operation)
  coverQueue = operation.catch(() => {})
  return operation
}
async function coverTick() {
  try {
    await initialize()
    const job = dueCover(candidates().covers)
    if (job) {
      await tryCover(job)
      if (!job.deleting && job.coverSource !== 'page1-v1')
        coverRetry.set(job.id, Date.now() + 600000)
    }
  } catch (_) {
    console.error('Local cover worker state unavailable')
  } finally {
    coverTimer = setTimeout(coverTick, 1500)
    coverTimer.unref()
  }
}
async function prepare(job) {
  await ensureFolder(job)
  let manifest = await pageStore.loadBatched(job.id)
  if (!manifest) {
    const detail = await galleryDetail(
      { gid: job.gid, token: job.token },
      cookieFor(job)
    )
    const total = Number(detail.list.total)
    if (!Number.isSafeInteger(total) || total < 1 || total > 100000)
      throw new Error('无法获取有效总页数')
    manifest = {
      seq: 0,
      version: 1,
      gid: job.gid,
      token: job.token,
      nextBatch: 1,
      seen: [],
      discoveryDone: false,
      pages: Array.from({ length: total }, (_, index) => ({
        number: index + 1,
        state: 'pending',
      })),
    }
    if (!job.category && detail.info?.category)
      job.category = detail.info.category
    mergeLinks(job, manifest, detail.list.list)
    await saveManifest(job, manifest)
    await update(job, { total })
  }
  if (
    manifest.gid !== job.gid ||
    manifest.token !== job.token ||
    !Array.isArray(manifest.pages) ||
    !manifest.pages.length
  )
    throw new Error('作品页记录不匹配')
  await update(job, { total: manifest.pages.length })
  return manifest
}
function imageFormat(header) {
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff)
    return 'jpg'
  if (
    header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'png'
  if (/^GIF8[79]a/.test(header.subarray(0, 6).toString())) return 'gif'
  if (
    header.subarray(0, 4).toString() === 'RIFF' &&
    header.subarray(8, 12).toString() === 'WEBP'
  )
    return 'webp'
  if (
    header.subarray(4, 8).toString() === 'ftyp' &&
    /avif|avis/.test(header.subarray(8, 40).toString())
  )
    return 'avif'
  if (header.subarray(0, 2).toString() === 'BM') return 'bmp'
  if (
    header.subarray(0, 4).equals(Buffer.from([73, 73, 42, 0])) ||
    header.subarray(0, 4).equals(Buffer.from([77, 77, 0, 42]))
  )
    return 'tiff'
  if (
    (header[0] === 0xff && header[1] === 0x0a) ||
    header.subarray(4, 8).toString() === 'JXL '
  )
    return 'jxl'
  return null
}
async function savedPage(job, page) {
  if (
    !page.file ||
    !/^\d+\.(jpg|jpeg|png|gif|webp|avif|bmp|tif|tiff|jxl)$/i.test(page.file) ||
    !page.bytes
  )
    return false
  const filename = safePath(path.join(job.folder, page.file))
  try {
    const stat = await regular(filename)
    if (!stat.isFile() || stat.size !== page.bytes) return false
    const handle = await fsp.open(filename, 'r')
    const header = Buffer.alloc(64)
    try {
      const { bytesRead } = await handle.read(header, 0, 64, 0)
      return (
        imageFormat(header.subarray(0, bytesRead)) ===
        path.extname(page.file).slice(1)
      )
    } finally {
      await handle.close()
    }
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}
async function fetchPage(job, manifest, page) {
  const cookie = cookieFor(job)
  if (job.deleting || job.paused)
    throw new Error(job.paused ? 'Download paused' : 'Download deleted')
  const imagePage = new URL(page.url)
  if (page.reloadToken) imagePage.searchParams.set('nl', page.reloadToken)
  let resolved
  try {
    resolved = await loadImg(imagePage.href, cookie, {}, false)
  } catch (error) {
    error.message = `获取图片页面失败：${error.message || '网络错误'}`
    throw error
  }
  if (job.deleting || job.paused)
    throw new Error(job.paused ? 'Download paused' : 'Download deleted')
  if (/\/g\/509\.(gif|png)/i.test(resolved.url))
    throw Object.assign(new Error('图片访问额度受限，请稍后重试'), {
      rateLimited: true,
    })
  const remote = new URL(resolved.url)
  if (
    !['http:', 'https:'].includes(remote.protocol) ||
    remote.username ||
    remote.password
  )
    throw new Error('图片链接无效')
  const source = Axios.CancelToken.source()
  cancellations.set(job.key, () => {
    source.cancel('Download deleted')
    stream?.destroy(new Error('Download deleted'))
  })
  let stream
  const deadline = setTimeout(() => {
    source.cancel('Image download timeout')
    stream?.destroy(new Error('图片下载超时'))
  }, 120000)
  const part = safePath(
    path.join(job.folder, `.ehentai-${job.id}-${page.number}.part`)
  )
  try {
    try {
      await regular(part)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    const response = await upstream.get(remote.href, {
      responseType: 'stream',
      timeout: 30000,
      cancelToken: source.token,
      headers: ['e-hentai.org', 'exhentai.org'].includes(remote.hostname)
        ? { Cookie: cookie }
        : {},
    })
    stream = response.data
    if (
      response.status !== 200 ||
      /^(text\/|application\/(json|xml))/.test(
        String(response.headers['content-type'] || '')
      )
    )
      throw new Error('服务器未返回有效图片')
    let header = Buffer.alloc(0)
    let bytes = 0
    const hash = crypto.createHash('sha256')
    const inspect = new Transform({
      transform(chunk, encoding, done) {
        bytes += chunk.length
        if (bytes > 100 * 1024 * 1024)
          return done(new Error('单张图片超过 100MB'))
        if (header.length < 64)
          header = Buffer.concat([
            header,
            chunk.subarray(0, 64 - header.length),
          ])
        hash.update(chunk)
        done(null, chunk)
      },
    })
    await pump(
      stream,
      inspect,
      fs.createWriteStream(part, { flags: 'w', mode: 0o664 })
    )
    const format = imageFormat(header)
    if (!format || !bytes)
      throw new Error('下载内容不是有效图片，未保存为完成页')
    const expected = Number(response.headers['content-length'])
    if (
      Number.isFinite(expected) &&
      expected > 0 &&
      !response.headers['content-encoding'] &&
      expected !== bytes
    )
      throw new Error('图片未下载完整')
    const file =
      String(page.number).padStart(Math.max(4, String(job.total).length), '0') +
      '.' +
      format
    Object.assign(page, {
      file,
      bytes,
      sha256: hash.digest('hex'),
      state: 'publishing',
    })
    await savePage(job, manifest, page)
    const target = safePath(path.join(job.folder, file))
    try {
      await regular(target)
      throw new Error('目标页文件已存在，未覆盖')
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    await fsp.chown(part, UID, GID)
    await fsp.rename(part, target)
    page.state = 'done'
    delete page.error
    delete page.reloadToken
  } catch (error) {
    const status = error.response?.status
    const networkFailure = ['ECONNRESET', 'ECONNREFUSED', 'ECONNABORTED', 'ETIMEDOUT', 'EPIPE', 'ENOTFOUND', 'EAI_AGAIN', 'ERR_STREAM_PREMATURE_CLOSE'].includes(error.code) ||
      /TLS|socket|timeout|timed out|图片下载超时/i.test(error.message || '') || status === 404 || status >= 500
    if (!job.deleting && !job.paused && networkFailure && ![403, 429, 509].includes(status)) {
      // Use only the site's reload token, on the next scheduled/manual attempt.
      if (typeof resolved.retryURL === 'string' && resolved.retryURL.length > 0 && resolved.retryURL.length <= 512)
        page.reloadToken = resolved.retryURL
      error.message = `连接图片节点失败：${error.message || '网络错误'}`
    }
    throw error
  } finally {
    cancellations.delete(job.key)
    clearTimeout(deadline)
    stream?.destroy()
    await fsp.unlink(part).catch((error) => {
      if (error.code !== 'ENOENT') throw error
    })
  }
}
async function discover(job, manifest) {
  const batch = await galleryDetailPage(
    { gid: job.gid, token: job.token, p: manifest.nextBatch },
    cookieFor(job)
  )
  const urls = (batch.list || []).map((page) => page.url).join('|')
  const fingerprint = urls
    ? crypto.createHash('sha256').update(urls).digest('hex')
    : ''
  let changed = []
  if (!fingerprint || manifest.seen.includes(fingerprint))
    manifest.discoveryDone = true
  else {
    manifest.seen.push(fingerprint)
    changed = mergeLinks(job, manifest, batch.list)
    manifest.nextBatch++
  }
  if (manifest.pages.every((page) => page.url)) manifest.discoveryDone = true
  await pageStore.patch(job.id, manifest, changed)
}
async function runJob(job) {
  if (active.has(job.key)) return
  localManifests.delete(job.id)
  active.add(job.key)
  try {
    if (job.paused || job.deleting) return
    await update(job, { state: 'running', message: '正在下载图片' })
    if (job.paused || job.deleting) return
    const manifest = await prepare(job)
    if (job.deleting || job.paused) return
    const restored = []
    for (const page of manifest.pages) {
      if (job.paused || job.deleting) return
      const previousState = page.state
      if (page.state === 'done' || page.state === 'publishing') {
        if (await savedPage(job, page)) {
          page.state = 'done'
          if (previousState !== page.state) restored.push(page)
          continue
        }
        page.state = 'pending'
      }
      if (job.retryRequested && page.state === 'failed') { page.state = 'pending'; page.retryAttempts = 0 }
      if (previousState !== page.state) restored.push(page)
    }
    if (
      job.retryRequested &&
      manifest.pages.some((page) => page.state === 'pending' && !page.url)
    ) {
      manifest.discoveryDone = false
      manifest.nextBatch = 0
      manifest.seen = []
    }
    await pageStore.patch(job.id, manifest, restored)
    await update(job, { retryRequested: false })
    await tryCover(job)
    let completed = manifest.pages.filter(
      (page) => page.state === 'done'
    ).length
    let failed = manifest.pages.filter((page) => page.state === 'failed').length
    let checkpoint = Date.now()
    const count = async () => {
      await update(job, { completed, failed }, false)
      if (Date.now() - checkpoint > 15000) {
        await saveIndex()
        checkpoint = Date.now()
      }
    }
    const wait = async (milliseconds) => {
      const until = Date.now() + milliseconds
      while (Date.now() < until) {
        if (job.deleting || job.paused) return false
        await new Promise(resolve => setTimeout(resolve, Math.min(250, until - Date.now())))
      }
      return !job.deleting && !job.paused
    }
    await count()
    // Finish the first pass before retrying failed pages, one attempt per round.
    for (let round = 0; round <= 3; round++) {
      const batch = manifest.pages.filter(page => round === 0
        ? page.state === 'pending'
        : page.state === 'failed' && (page.retryAttempts || 0) < 3)
      if (!batch.length) continue
      if (round > 0) {
        await update(job, { message: `第 ${round}/3 轮重试，共 ${batch.length} 页` })
        if (batch.some(page => !page.url)) {
          manifest.discoveryDone = false
          manifest.nextBatch = 0
          manifest.seen = []
        }
      }
      for (const page of batch) {
        if (job.deleting || job.paused) return
        const delay = Math.max(round > 0 ? [0, 1500, 3000, 6000][round] : 0, cooldownUntil - Date.now())
        if (delay > 0 && !await wait(delay)) return
        if (round > 0) {
          page.retryAttempts = (page.retryAttempts || 0) + 1
          await savePage(job, manifest, page)
        }
        try {
          while (!page.url && !manifest.discoveryDone) {
            if (job.deleting || job.paused) return
            await discover(job, manifest)
            if (!page.url && !await wait(1500)) return
          }
          if (!page.url) throw new Error('无法获取此页阅读地址')
          if (job.deleting || job.paused) return
          await fetchPage(job, manifest, page)
        } catch (error) {
          if (job.paused && !job.deleting) {
            await savePage(job, manifest, page)
            await count()
            return
          }
          if (job.deleting) return
          page.state = 'failed'
          const limited = error.rateLimited || [429, 509, 403].includes(error.response?.status)
          page.error = limited ? '图片访问额度或频率受限，请稍后重试' : error.message || '图片下载失败'
          if (limited) cooldownUntil = Date.now() + 300000
        }
        await savePage(job, manifest, page)
        completed = manifest.pages.filter(item => item.state === 'done').length
        failed = manifest.pages.filter(item => item.state === 'failed').length
        if (page.number === 1 && page.state === 'done') await tryCover(job)
        await count()
      }
    }
    await count()
    if (job.completed === job.total) await pageStore.compact(job.id)
    if (job.paused || job.deleting) return
    await update(job, {
      state: job.completed === job.total ? 'done' : 'error',
      message:
        job.completed === job.total
          ? '全部图片已保存'
          : `${job.failed} 页失败，可点击重试失败页`,
    })
  } catch (error) {
    if (job.deleting || job.paused) return
    await update(job, {
      state: 'error',
      message: error.message || '下载失败，可重试未完成页',
    })
  } finally {
    active.delete(job.key)
    if (job.paused && !job.deleting) await saveIndex()
  }
}
async function tick() {
  try {
    await initialize()
    for (const job of candidates().deleting) {
      await removeJob(job.account, job.gid, job.token)
    }
    const current = candidates()
    const pending = current.pending
    if (pending.length && Date.now() >= cooldownUntil) {
      const job = pending[cursor++ % pending.length]
      await runJob(job)
    }
  } catch (_) {
    console.error('Image download worker state unavailable')
  } finally {
    timer = setTimeout(tick, 1500)
    timer.unref()
  }
}
function start() {
  if (!coverTimer) {
    coverTimer = setTimeout(coverTick, 1000)
    coverTimer.unref()
  }
  if (!timer) {
    timer = setTimeout(tick, 1000)
    timer.unref()
  }
}
async function getJob(account, gid, token) {
  await initialize()
  return publicJob(jobs.get(keyFor(account, gid, token)))
}
async function listJobs(account, offset = 0) {
  await initialize()
  const result = taskStore.list(account, offset)
  return {
    jobs: result.jobs.map((job) => publicJob(jobs.get(job.key) || job)),
    total: result.total,
    offset,
    limit: 50,
  }
}
async function controlJob(account, gid, token, action) {
  await initialize()
  const key = keyFor(account, gid, token)
  const job = jobs.get(key)
  if (!job || job.deleting || job.source === 'upload')
    throw new Error('下载任务不存在或不支持此操作')
  if (!['start', 'pause'].includes(action)) throw new Error('下载操作无效')
  if (job.state === 'done') return publicJob(job)
  if (action === 'pause') {
    await update(job, { paused: true, state: 'paused', message: '下载已暂停' })
    cancellations.get(key)?.()
    // Do not allow an immediate resume to turn cancellation into a failed page.
    while (active.has(key))
      await new Promise((resolve) => setTimeout(resolve, 100))
    return publicJob(job)
  }
  if (['queued', 'running'].includes(job.state) && !job.paused)
    return publicJob(job)
  if (active.has(key))
    throw Object.assign(new Error('任务正在暂停，请稍后再开始'), {
      status: 409,
    })
  await update(job, {
    paused: false,
    state: 'queued',
    retryRequested: true,
    message: '已排队，继续下载未完成页',
  })
  start()
  return publicJob(job)
}
async function enqueue(account, gid, token, input) {
  await initialize()
  const key = keyFor(account, gid, token)
  let job = jobs.get(key)
  if (job) {
    if (job.deleting) throw new Error('任务正在删除')
    if (job.source === 'upload')
      throw new Error('本地上传作品不使用在线下载重试')
    if (input.retry === true && job.state === 'error' && !active.has(key))
      await update(job, {
        state: 'queued',
        retryRequested: true,
        message: '已排队，只补失败或缺失的页',
      })
    return publicJob(job)
  }
  if (jobs.size >= 10000) throw new Error('任务数量已达上限')
  const rating =
    input.rating == null || input.rating === '' ? NaN : Number(input.rating)
  job = {
    id: crypto.randomBytes(16).toString('hex'),
    key,
    account,
    gid,
    token,
    title: String(input.title || gid).slice(0, 2048),
    category: String(input.category || '').slice(0, 40),
    rating:
      Number.isFinite(rating) && rating >= 0 && rating <= 5 ? rating : null,
    total:
      Number.isSafeInteger(Number(input.filecount)) &&
      Number(input.filecount) > 0
        ? Number(input.filecount)
        : 0,
    completed: 0,
    failed: 0,
    state: 'queued',
    message: '已排队，等待下载图片',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  jobs.set(key, job)
  invalidateWorkerCandidates()
  dirty.add(key)
  try {
    await saveIndex()
  } catch (error) {
    jobs.delete(key)
    invalidateWorkerCandidates()
    dirty.delete(key)
    throw error
  }
  return publicJob(job)
}
// Invalidate cached reading manifests whenever downloads or page repairs change them.
const localManifests = new Map()
async function localBook(account, gid, token) {
  await initialize()
  const job = jobs.get(keyFor(account, gid, token))
  if (!readable(job)) return null
  let manifest = localManifests.get(job.id)
  if (!manifest) {
    manifest = pageStore.load(job.id)
    if (
      !manifest ||
      manifest.gid !== gid ||
      manifest.token !== token ||
      !Array.isArray(manifest.pages)
    )
      throw new Error('本地作品页记录无效')
    manifest = {
      pages: manifest.pages.map(({ number, state, file, bytes }) => ({
        number,
        state,
        file,
        bytes,
      })),
    }
    localManifests.set(job.id, manifest)
    if (localManifests.size > 4)
      localManifests.delete(localManifests.keys().next().value)
  }
  return { job, manifest }
}
async function retryLocalPage(account, gid, token, number) {
  await initialize()
  if (!Number.isSafeInteger(number) || number < 1) throw new Error('无效页码')
  const job = jobs.get(keyFor(account, gid, token))
  if (!readable(job) || job.source === 'upload') throw new Error('此作品不支持单页补下载')
  if (active.has(job.key) || coverOperations.has(job.key))
    throw Object.assign(new Error('此书正在处理，请稍后重试'), { status: 409 })
  if (Date.now() < cooldownUntil)
    throw Object.assign(new Error('图片访问频率受限，请稍后重试'), { status: 429 })
  active.add(job.key)
  let manifest, page
  try {
    manifest = pageStore.load(job.id)
    page = manifest?.pages[number - 1]
    if (!page || page.number !== number) throw new Error('页记录不存在')
    if (await savedPage(job, page)) {
      page.state = 'done'
      delete page.error
    } else {
      if (!page.url) {
        manifest.discoveryDone = false
        manifest.nextBatch = 0
        manifest.seen = []
        while (!page.url && !manifest.discoveryDone) {
          if (job.paused || job.deleting) throw new Error('下载已停止')
          await discover(job, manifest)
        }
      }
      if (!page.url) throw new Error('无法获取此页阅读地址')
      await fetchPage(job, manifest, page)
    }
    await savePage(job, manifest, page)
    const completed = manifest.pages.filter(item => item.state === 'done').length
    const failed = manifest.pages.filter(item => item.state === 'failed').length
    if (!job.deleting && !job.paused) {
      await update(job, { completed, failed, state: completed === job.total ? 'done' : 'error',
        message: completed === job.total ? '全部图片已保存' : `${failed} 页失败，可点击重试失败页` })
      if (number === 1) { coverRetry.delete(job.id); await tryCover(job) }
      if (completed === job.total) await pageStore.compact(job.id)
    }
    return { success: true, job: publicJob(job) }
  } catch (error) {
    if (page && !job.deleting && !job.paused) {
      page.state = 'failed'
      page.error = error.message || '图片下载失败'
      if (error.rateLimited || [403, 429, 509].includes(error.response?.status)) cooldownUntil = Date.now() + 300000
      await savePage(job, manifest, page)
      await update(job, {
        completed: manifest.pages.filter(item => item.state === 'done').length,
        failed: manifest.pages.filter(item => item.state === 'failed').length,
        state: 'error', message: page.error,
      })
    }
    throw error
  } finally {
    localManifests.delete(job.id)
    active.delete(job.key)
  }
}
async function localPages(account, gid, token, batch) {
  if (!Number.isSafeInteger(batch) || batch < 0) throw new Error('无效页码')
  const book = await localBook(account, gid, token)
  if (!book) return null
  return {
    total: book.manifest.pages.length,
    list: book.manifest.pages
      .slice(batch * 20, batch * 20 + 20)
      .map((page) => ({
        url: `/ehentaiview/api/downloads/${gid}/${token}/image/${page.number}`,
        thumb: '',
        aspectratio: 210 / 297,
      })),
  }
}
async function localFile(account, gid, token, number) {
  const book = await localBook(account, gid, token)
  if (!book) throw new Error('作品尚未下载完成')
  const page = book.manifest.pages[number - 1]
  if (
    !page ||
    page.number !== number ||
    page.state !== 'done' ||
    !/^\d+\.(jpg|jpeg|png|gif|webp|avif|bmp|tif|tiff|jxl)$/i.test(page.file)
  )
    throw new Error('本地图片不可用')
  const filename = safePath(path.join(book.job.folder, page.file))
  const stat = await regular(filename)
  if (!stat.isFile() || stat.size !== page.bytes)
    throw new Error('本地图片缺失或损坏')
  return filename
}
async function coverFile(account, gid, token) {
  await initialize()
  const job = jobs.get(keyFor(account, gid, token))
  if (
    !job?.deleting &&
    job?.coverSource === 'page1-v1' &&
    job.cover === '.ehentai-cover-page1-v1.jpg'
  ) {
    const file = safePath(path.join(job.folder, job.cover))
    try {
      if ((await regular(file)).isFile()) return file
    } catch (_) {}
  }
  // Older downloads already contain a durable first-page cover, no upstream needed.
  return localFile(account, gid, token, 1)
}
async function localImage(account, url) {
  let parsed
  try {
    parsed = new URL(url)
  } catch (_) {
    return null
  }
  if (!['e-hentai.org', 'exhentai.org'].includes(parsed.hostname)) return null
  const match = parsed.pathname.match(/^\/s\/[a-z0-9]+\/(\d+)-(\d+)$/i)
  if (!match) return null
  await initialize()
  const job = [...jobs.values()].find(
    (item) =>
      item.account === account && item.gid === match[1] && item.state === 'done'
  )
  if (!job) return null
  return `/ehentaiview/api/downloads/${job.gid}/${job.token}/image/${Number(
    match[2]
  )}`
}
async function removeJob(account, gid, token) {
  await initialize()
  const key = keyFor(account, gid, token)
  if (removals.has(key)) return removals.get(key)
  const job = jobs.get(key)
  if (!job) return
  const operation = (async () => {
    await update(job, { deleting: true, message: '正在删除' })
    cancellations.get(key)?.()
    while (active.has(key) || coverOperations.has(key))
      await new Promise((resolve) => setTimeout(resolve, 100))
    try {
      if (job.folder) {
        const directory = safePath(job.folder)
        let stat
        try {
          stat = await regular(directory)
        } catch (error) {
          if (error.code !== 'ENOENT') throw error
        }
        if (stat) {
          if (!stat.isDirectory()) throw new Error('作品目录无效')
          const marker = storage.get('book-folders', job.id)
          if (
            !marker ||
            marker.gid !== gid ||
            marker.token !== token ||
            marker.folder !== job.folder
          )
            throw new Error('作品目录标识不匹配，未删除')
          await fsp.rm(directory, { recursive: true, force: false })
        }
      }
      storage.open().transaction(() => {
        taskStore.remove(key)
        pageStore.remove(job.id)
      })()
      jobs.delete(key)
      invalidateWorkerCandidates()
      dirty.delete(key)
      localManifests.delete(job.id)
      coverRetry.delete(job.id)
    } catch (error) {
      await update(job, {
        deleting: false,
        state: 'error',
        message: '删除失败：' + error.message,
      })
      throw error
    }
  })()
  removals.set(key, operation)
  try {
    await operation
  } finally {
    removals.delete(key)
  }
}
async function importBook(session) {
  await initialize()
  if (jobs.size >= 10000) throw new Error('任务数量已达上限')
  const gid =
    '9' +
    Date.now() +
    crypto.randomBytes(4).readUInt32BE(0).toString().padStart(10, '0')
  const token = 'upload' + crypto.randomBytes(8).toString('hex')
  const key = keyFor(session.account, gid, token)
  const folder = session.existingFolder || folderName(session.title, gid, token)
  const source = session.existingFolder
    ? safePath(folder)
    : safePath('.ehentai-upload-' + session.id)
  const directory = safePath(folder)
  if (!(await regular(source)).isDirectory()) throw new Error('上传目录无效')
  if (!session.existingFolder)
    try {
      await fsp.lstat(directory)
      throw new Error('作品目录已存在')
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  const job = {
    id: crypto.randomBytes(16).toString('hex'),
    key,
    gid,
    token,
    account: session.account,
    title: session.title,
    folder,
    source: 'upload',
    state: 'done',
    total: session.pages.length,
    completed: session.pages.length,
    failed: 0,
    rating: null,
    category: '',
    message: '上传完成',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
  if (!session.existingFolder)
    storage.put('upload-staging', session.id, {
      account: session.account,
      target: folder,
      jobId: job.id,
      gid,
      token,
    })
  if (!session.existingFolder) await fsp.rename(source, directory)
  try {
    await pageStore.stageImport(job.id, session.pages)
    if (session.cancelled) throw new Error('上传已取消')
    storage.open().transaction(() => {
      pageStore.publishImport(job.id, {
        version: 1,
        gid,
        token,
        compacted: true,
      })
      storage.put('book-folders', job.id, { gid, token, folder })
      taskStore.save([job])
      if (!session.existingFolder) storage.remove('upload-staging', session.id)
    })()
  } catch (error) {
    pageStore.remove(job.id)
    if (!session.existingFolder) await fsp.rename(directory, source)
    throw error
  }
  jobs.set(key, job)
  invalidateWorkerCandidates()
  return publicJob(job)
}
let syncing
async function syncLibrary(account) {
  if (!account) throw new Error('请先配置 Cookies')
  if (syncing)
    throw Object.assign(new Error('书库正在同步，请稍后再试'), { status: 409 })
  syncing = true
  try {
    await initialize()
    const known = new Set([...jobs.values()].map((job) => job.folder))
    for (const value of Object.values(storage.collection('book-folders')))
      known.add(value.folder)
    const result = { imported: 0, skipped: 0, coversGenerated: 0, errors: [] }
    const directory = await fsp.opendir(root)
    for await (const entry of directory) {
      if (
        !entry.isDirectory() ||
        entry.name.startsWith('.') ||
        entry.name.toLowerCase().startsWith('downloading') ||
        known.has(entry.name)
      )
        continue
      try {
        const folder = safePath(entry.name)
        if (!(await regular(folder)).isDirectory()) continue
        const entries = await fsp.readdir(folder, { withFileTypes: true })
        const pages = []
        for (const file of entries) {
          if (!file.isFile()) continue
          const match = file.name.match(
            /^(\d+)\.(jpg|jpeg|png|gif|webp|avif|bmp|tif|tiff|jxl)$/i
          )
          if (!match) continue
          const number = Number(match[1])
          if (!Number.isSafeInteger(number) || number < 1)
            throw new Error('图片编号无效')
          const stat = await regular(path.join(folder, file.name))
          if (!stat.size) throw new Error('图片文件为空')
          pages.push({
            number,
            file: file.name,
            bytes: stat.size,
            state: 'done',
          })
        }
        pages.sort((a, b) => a.number - b.number)
        if (
          !pages.length ||
          pages.length > 10000 ||
          pages.some((page, index) => page.number !== index + 1)
        )
          throw new Error('图片必须从 1 开始连续编号且不能重复，最多 10000 页')
        const job = await importBook({
          account,
          title: entry.name,
          existingFolder: entry.name,
          pages,
        })
        known.add(entry.name)
        result.imported++
        await tryCover(jobs.get(keyFor(account, job.gid, job.token)))
      } catch (error) {
        result.skipped++
        if (result.errors.length < 20)
          result.errors.push({ folder: entry.name, message: error.message })
      }
    }
    // Use existing records in batches; no directory scan or full-list API response.
    let checked = 0
    for (const job of jobs.values()) {
      if (++checked % 100 === 0) await new Promise(resolve => setImmediate(resolve))
      if (String(job.account) !== String(account) || job.deleting || job.state !== 'done' || job.coverSource === 'page1-v1') continue
      coverRetry.delete(job.id)
      await tryCover(job)
      if (job.deleting) continue
      if (job.coverSource === 'page1-v1') result.coversGenerated++
      else if (result.errors.length < 20) result.errors.push({ folder: job.folder, message: '封面未能生成，请稍后同步重试' })
    }
    return result
  } finally {
    syncing = false
  }
}
module.exports = {
  retryLocalPage,
  syncLibrary,
  controlJob,
  importBook,
  start,
  removeJob,
  getJob,
  listJobs,
  enqueue,
  localPages,
  localFile,
  coverFile,
  localImage,
}
