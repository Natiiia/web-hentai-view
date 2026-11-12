const fs = require('fs')
const path = require('path')
const valid = require('./validateDownloadJob')
let Database
try {
  Database = require('better-sqlite3')
} catch (_) {
  Database = require('/opt/download-db/node_modules/better-sqlite3')
}
const directory = path.resolve(__dirname, '../../../data')
let db
function read(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return fallback
    throw new Error('无法迁移数据文件：' + path.basename(file))
  }
}
function open() {
  if (db) return db
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  const filename = path.join(directory, 'image-downloads.sqlite')
  const connection = new Database(filename)
  try {
    fs.chmodSync(filename, 0o600)
    connection.pragma('journal_mode = WAL')
    connection.pragma('synchronous = FULL')
    connection.pragma('busy_timeout = 5000')
    connection.exec(`CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS download_jobs(key TEXT PRIMARY KEY,id TEXT NOT NULL UNIQUE,account TEXT NOT NULL,created_at INTEGER NOT NULL,data TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS download_jobs_account_created ON download_jobs(account,created_at DESC,id DESC);
      CREATE TABLE IF NOT EXISTS app_records(namespace TEXT NOT NULL,key TEXT NOT NULL,data TEXT NOT NULL,PRIMARY KEY(namespace,key)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS book_headers(id TEXT PRIMARY KEY,data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS book_pages(book_id TEXT NOT NULL,number INTEGER NOT NULL,data TEXT NOT NULL,PRIMARY KEY(book_id,number)) WITHOUT ROWID;`)
    // Import task rows before other records so book migration always sees the canonical table.
    connection.transaction(() => {
      if (
        connection
          .prepare(
            "SELECT value FROM metadata WHERE key = 'legacy_json_imported'"
          )
          .get()
      )
        return
      const legacy = path.join(directory, 'image-download-jobs.json')
      let value = { jobs: [] }
      try {
        value = JSON.parse(fs.readFileSync(legacy, 'utf8'))
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
      if (!Array.isArray(value.jobs)) throw new Error('旧下载任务总表格式错误')
      const insert = connection.prepare(
        'INSERT INTO download_jobs(key,id,account,created_at,data) VALUES (?,?,?,?,?)'
      )
      for (const job of value.jobs) {
        valid(job)
        insert.run(
          job.key,
          job.id,
          String(job.account),
          job.createdAt || 0,
          JSON.stringify(job)
        )
      }
      connection
        .prepare(
          "INSERT INTO metadata(key,value) VALUES ('legacy_json_imported',?)"
        )
        .run(new Date().toISOString())
    })()
    connection.transaction(() => {
      if (
        connection
          .prepare("SELECT value FROM metadata WHERE key='unified_storage_v1'")
          .get()
      )
        return
      const put = connection.prepare(
        'INSERT INTO app_records(namespace,key,data) VALUES (?,?,?)'
      )
      const insert = (ns, key, value) => {
        if (value !== undefined) put.run(ns, key, JSON.stringify(value))
      }
      const profiles = read(path.join(directory, 'profiles.json'), {
        initialized: false,
        profiles: [],
      })
      if (!Array.isArray(profiles.profiles)) throw new Error('人员数据格式错误')
      insert('settings', 'profiles', profiles)
      insert(
        'settings',
        'cookies',
        read(
          process.env.EHENTAI_AUTH_FILE ||
            path.join(directory, 'ehentai-auth.json'),
          null
        )
      )
      const filters = read(
        process.env.GALLERY_FILTERS_FILE ||
          path.join(directory, 'gallery-filters.json'),
        { version: 1, users: {} }
      )
      if (
        filters.version !== 1 ||
        !filters.users ||
        typeof filters.users !== 'object'
      )
        throw new Error('过滤器数据格式错误')
      for (const [key, value] of Object.entries(filters.users))
        insert('filters', key, value)
      for (const [key, value] of Object.entries(
        read(path.join(directory, 'gallery-positions.json'), {})
      ))
        insert('positions', key, value)
      const historyDir = path.join(directory, 'reading-history')
      const files = fs.existsSync(historyDir) ? fs.readdirSync(historyDir) : []
      for (const file of files.filter((file) =>
        /^[a-z0-9-]+\.json$/i.test(file)
      )) {
        const id = file.slice(0, -5)
        const value = read(path.join(historyDir, file), {})
        if (
          !Array.isArray(value.history) ||
          !value.progress ||
          typeof value.progress !== 'object'
        )
          throw new Error('阅读记录格式错误')
        insert('history', id, {
          history: value.history,
          searches: value.searches || [],
          tags: value.tags || [],
        })
        for (const [key, progress] of Object.entries(value.progress))
          insert('progress:' + id, key, progress)
      }
      insert(
        'archive',
        'torrent-tasks',
        read(path.join(directory, 'download-jobs.json'), null)
      )
      const jobs = connection
        .prepare('SELECT data FROM download_jobs')
        .all()
        .map((row) => JSON.parse(row.data))
      const library = path.resolve(
        process.env.DOWNLOAD_LIBRARY || '/app/library'
      )
      const header = connection.prepare(
        'INSERT INTO book_headers(id,data) VALUES (?,?)'
      )
      const page = connection.prepare(
        'INSERT INTO book_pages(book_id,number,data) VALUES (?,?,?)'
      )
      for (const job of jobs) {
        if (!job.folder || !/^[a-f0-9]{32}$/.test(job.id)) continue
        const folder = path.resolve(library, job.folder)
        if (!folder.startsWith(library + path.sep))
          throw new Error('书库迁移路径无效')
        let current = library
        let exists = true
        for (const part of path.relative(library, folder).split(path.sep)) {
          current = path.join(current, part)
          try {
            if (fs.lstatSync(current).isSymbolicLink())
              throw new Error('书库路径包含符号链接')
          } catch (error) {
            if (error.code === 'ENOENT') {
              exists = false
              break
            }
            throw error
          }
        }
        if (!exists) continue
        const markerFile = path.join(folder, '.ehentai-book.json')
        if (
          fs.existsSync(markerFile) &&
          fs.lstatSync(markerFile).isSymbolicLink()
        )
          throw new Error('作品标识包含符号链接')
        const marker = read(markerFile, null)
        if (marker) {
          if (marker.gid !== job.gid || marker.token !== job.token)
            throw new Error('作品标识不匹配')
          insert('book-folders', job.id, {
            gid: job.gid,
            token: job.token,
            folder: job.folder,
          })
        }
        const filename = path.join(folder, `.ehentai-pages-${job.id}.json`)
        if (fs.existsSync(filename) && fs.lstatSync(filename).isSymbolicLink())
          throw new Error('书库页记录包含符号链接')
        const manifest = read(filename, null)
        if (!manifest) continue
        if (
          manifest.gid !== job.gid ||
          manifest.token !== job.token ||
          !Array.isArray(manifest.pages)
        )
          throw new Error('书库页记录不匹配')
        let raw = ''
        const journal = path.join(folder, `.ehentai-pages-${job.id}.journal`)
        try {
          if (fs.lstatSync(journal).isSymbolicLink())
            throw new Error('页日志包含符号链接')
          raw = fs.readFileSync(journal, 'utf8')
        } catch (error) {
          if (error.code !== 'ENOENT') throw error
        }
        for (const line of raw
          .slice(0, raw.lastIndexOf('\n') + 1)
          .split('\n')
          .filter(Boolean)) {
          const item = JSON.parse(line)
          if (item.seq <= (manifest.seq || 0)) continue
          if (
            !Number.isSafeInteger(item.seq) ||
            !Number.isSafeInteger(item.page?.number) ||
            item.page.number < 1 ||
            item.page.number > manifest.pages.length
          )
            throw new Error('页日志格式错误')
          manifest.pages[item.page.number - 1] = item.page
          manifest.seq = item.seq
        }
        const { pages, ...data } = manifest
        header.run(job.id, JSON.stringify(data))
        for (const item of pages)
          page.run(job.id, item.number, JSON.stringify(item))
      }
      connection
        .prepare(
          "INSERT INTO metadata(key,value) VALUES ('unified_storage_v1',?)"
        )
        .run(new Date().toISOString())
    })()
    db = connection
    return db
  } catch (error) {
    connection.close()
    throw error
  }
}
function get(namespace, key, fallback = null) {
  const row = open()
    .prepare('SELECT data FROM app_records WHERE namespace=? AND key=?')
    .get(namespace, key)
  return row ? JSON.parse(row.data) : fallback
}
function put(namespace, key, value) {
  open()
    .prepare(
      'INSERT INTO app_records(namespace,key,data) VALUES (?,?,?) ON CONFLICT(namespace,key) DO UPDATE SET data=excluded.data WHERE app_records.data != excluded.data'
    )
    .run(namespace, key, JSON.stringify(value))
}
function collection(namespace) {
  return Object.fromEntries(
    open()
      .prepare('SELECT key,data FROM app_records WHERE namespace=?')
      .all(namespace)
      .map((row) => [row.key, JSON.parse(row.data)])
  )
}
function replace(namespace, values) {
  const database = open()
  database.transaction(() => {
    const before = new Map(
      database
        .prepare('SELECT key,data FROM app_records WHERE namespace=?')
        .all(namespace)
        .map((row) => [row.key, row.data])
    )
    const save = database.prepare(
      'INSERT INTO app_records(namespace,key,data) VALUES (?,?,?) ON CONFLICT(namespace,key) DO UPDATE SET data=excluded.data'
    )
    for (const [key, value] of Object.entries(values)) {
      const data = JSON.stringify(value)
      if (before.get(key) !== data) save.run(namespace, key, data)
      before.delete(key)
    }
    const remove = database.prepare(
      'DELETE FROM app_records WHERE namespace=? AND key=?'
    )
    for (const key of before.keys()) remove.run(namespace, key)
  })()
}
function remove(namespace, key) {
  open()
    .prepare('DELETE FROM app_records WHERE namespace=? AND key=?')
    .run(namespace, key)
}
function removeCollection(namespace) {
  open().prepare('DELETE FROM app_records WHERE namespace=?').run(namespace)
}
module.exports = {
  open,
  get,
  put,
  collection,
  replace,
  remove,
  removeCollection,
}
