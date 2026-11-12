const fs = require('fs')
const fsp = fs.promises
const path = require('path')
const crypto = require('crypto')
const { Transform, pipeline } = require('stream')
const { promisify } = require('util')
const storage = require('../storage/database')
const { validateUploadFiles } = require('../../../shared/uploadFiles')
const importImage = require('./importImage')
const pump = promisify(pipeline)
const root = path.resolve(process.env.DOWNLOAD_LIBRARY || '/app/library')
const UID = Number(process.env.DOWNLOAD_UID || 1000)
const GID = Number(process.env.DOWNLOAD_GID || 1000)
const sessions = new Map()
let initialized
let timer
let conversion = Promise.resolve()
function staging(id) {
  if (!/^[a-f0-9]{32}$/.test(id)) throw new Error('上传标识无效')
  return path.join(root, '.ehentai-upload-' + id)
}
async function cleanup(id, record) {
  await fsp.rm(staging(id), { recursive: true, force: true })
  // Also recover a crash between directory publication and SQLite commit.
  if (
    record?.target &&
    /^[a-f0-9]{32}$/.test(record.jobId || '') &&
    /^\d+$/.test(record.gid || '') &&
    /^upload[a-f0-9]{16}$/.test(record.token || '') &&
    path.basename(record.target) === record.target &&
    record.target.endsWith(` [${record.gid}-${record.token}]`) &&
    !storage.get('book-folders', record.jobId)
  )
    await fsp.rm(path.join(root, record.target), {
      recursive: true,
      force: true,
    })
  if (
    /^[a-f0-9]{32}$/.test(record?.jobId || '') &&
    !storage.get('book-folders', record.jobId)
  )
    require('./pageStore').remove(record.jobId)
  storage.remove('upload-staging', id)
}
async function discard(session) {
  session.cancelled = true
  if (session.busy || session.receiving || session.operations.size) return
  await cleanup(session.id, storage.get('upload-staging', session.id))
  sessions.delete(session.id)
}
async function initialize() {
  if (!initialized)
    initialized = (async () => {
      for (const [id, record] of Object.entries(
        storage.collection('upload-staging')
      )) {
        if (/^[a-f0-9]{32}$/.test(id)) await cleanup(id, record)
      }
    })()
  return initialized
}
function start() {
  if (timer) return
  void initialize().catch(() =>
    console.error('Upload staging cleanup unavailable')
  )
  timer = setInterval(() => {
    for (const session of sessions.values())
      if (session.failure || Date.now() - session.updatedAt > 3600000)
        void discard(session).catch(() => {})
  }, 60000)
  timer.unref()
}
function find(id, account, profile) {
  const session = sessions.get(id)
  if (!session || session.account !== account || session.profile !== profile)
    throw Object.assign(new Error('上传会话不存在或已失效，请重新上传'), {
      status: 404,
    })
  if (session.failure) {
    const failure = session.failure
    if (!session.busy && !session.receiving && !session.operations.size)
      sessions.delete(id)
    throw failure
  }
  if (session.cancelled) throw new Error('上传已取消')
  session.updatedAt = Date.now()
  return session
}
async function create(account, profile, input) {
  await initialize()
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title || title.length > 200) throw new Error('请输入 1–200 字的书名')
  const files = validateUploadFiles(input.files, input.naming || null)
  if (sessions.size >= 3) throw new Error('同时上传的书籍过多，请稍后重试')
  const id = crypto.randomBytes(16).toString('hex')
  const session = {
    id,
    title,
    files,
    account,
    profile,
    pages: [],
    received: 0,
    receiving: false,
    operations: new Set(),
    updatedAt: Date.now(),
    busy: false,
    cancelled: false,
  }
  storage.put('upload-staging', id, { account, createdAt: Date.now() })
  try {
    await fsp.mkdir(staging(id), { mode: 0o775 })
    await fsp.chown(staging(id), UID, GID)
    sessions.set(id, session)
  } catch (error) {
    await discard(session)
    throw error
  }
  return { id, total: files.length }
}
async function page(id, account, profile, number, req) {
  const session = find(id, account, profile)
  if (
    session.busy ||
    session.receiving ||
    number !== session.received + 1 ||
    !session.files[number - 1]
  )
    throw new Error('请按连续页码依次上传，不可重复或并行上传')
  session.receiving = true
  const expected = session.files[number - 1]
  const ext = path.extname(expected.name).slice(1).toLowerCase()
  const source = path.join(staging(id), `.source-${number}.${ext}`)
  const file =
    String(number).padStart(
      Math.max(4, String(session.files.length).length),
      '0'
    ) + '.webp'
  const target = path.join(staging(id), file)
  try {
    // At most two accepted pages per book: current conversion and one lookahead.
    while (session.operations.size >= 2)
      await session.operations.values().next().value
    if (session.cancelled) throw session.failure || new Error('上传已取消')
    const directory = await fsp.lstat(staging(id))
    if (!directory.isDirectory() || directory.isSymbolicLink())
      throw new Error('上传目录无效')
    if (
      String(req.get('Content-Type') || '').split(';')[0] !==
      'application/octet-stream'
    )
      throw new Error('图片上传格式无效')
    let bytes = 0
    await pump(
      req,
      new Transform({
        transform(chunk, encoding, done) {
          bytes += chunk.length
          done(
            bytes > expected.size ? new Error('图片大小与文件清单不符') : null,
            chunk
          )
        },
      }),
      fs.createWriteStream(source, { flags: 'wx', mode: 0o664 })
    )
    if (bytes !== expected.size) throw new Error('图片上传不完整')
    const operation = conversion
      .then(async () => {
        if (session.cancelled) throw session.failure || new Error('上传已取消')
        await importImage(source, target, ext)
        await fsp.chown(target, UID, GID)
        const stat = await fsp.stat(target)
        if (!stat.size) throw new Error('转换后的图片为空')
        if (session.cancelled) throw session.failure || new Error('上传已取消')
        session.pages.push({ number, file, bytes: stat.size, state: 'done' })
        session.updatedAt = Date.now()
      })
      .catch((error) => {
        session.failure = session.failure || error
        session.cancelled = true
        throw session.failure
      })
    const tracked = operation.finally(async () => {
      await fsp.unlink(source).catch(() => {})
      session.operations.delete(tracked)
      if (
        session.cancelled &&
        !session.busy &&
        !session.receiving &&
        !session.operations.size
      ) {
        await cleanup(session.id, storage.get('upload-staging', session.id))
        // Retain the small error tombstone until the next request reports the real cause.
        if (!session.failure) sessions.delete(session.id)
      }
    })
    session.operations.add(tracked)
    conversion = tracked.catch(() => {})
    session.received++
    return {
      received: session.received,
      completed: session.pages.length,
      total: session.files.length,
    }
  } catch (error) {
    session.failure = session.failure || error
    session.cancelled = true
    await fsp.unlink(source).catch(() => {})
    throw session.failure
  } finally {
    session.receiving = false
    if (session.cancelled) await discard(session)
  }
}
async function finish(id, account, profile) {
  const session = find(id, account, profile)
  if (
    session.busy ||
    session.receiving ||
    session.received !== session.files.length
  )
    throw new Error('图片尚未全部上传完成')
  session.busy = true
  try {
    await Promise.all([...session.operations])
    if (session.failure || session.cancelled)
      throw session.failure || new Error('上传已取消')
    if (session.pages.length !== session.files.length)
      throw new Error('图片处理尚未完成')
    const job = await require('./jobs').importBook(session)
    sessions.delete(id)
    return job
  } catch (error) {
    session.cancelled = true
    throw error
  } finally {
    session.busy = false
    if (session.cancelled) await discard(session)
  }
}
async function cancel(id, account, profile) {
  const session = sessions.get(id)
  if (!session || session.account !== account || session.profile !== profile)
    return
  await discard(session)
}
module.exports = { start, create, page, finish, cancel }
