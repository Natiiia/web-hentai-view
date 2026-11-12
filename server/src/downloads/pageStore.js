const storage = require('../storage/database')
function load(id) {
  const db = storage.open()
  const row = db.prepare('SELECT data FROM book_headers WHERE id=?').get(id)
  if (!row) return null
  return {
    ...JSON.parse(row.data),
    pages: db
      .prepare('SELECT data FROM book_pages WHERE book_id=? ORDER BY number')
      .all(id)
      .map((row) => JSON.parse(row.data)),
  }
}
const yieldIO = () => new Promise((resolve) => setImmediate(resolve))
function header(id, manifest) {
  const { pages, ...record } = manifest
  storage
    .open()
    .prepare(
      'INSERT INTO book_headers(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data'
    )
    .run(id, JSON.stringify(record))
}
async function patch(id, manifest, pages) {
  const db = storage.open()
  const put = db.prepare(
    'INSERT INTO book_pages(book_id,number,data) VALUES (?,?,?) ON CONFLICT(book_id,number) DO UPDATE SET data=excluded.data WHERE book_pages.data != excluded.data'
  )
  const batch = db.transaction((values) => {
    for (const value of values) put.run(id, value.number, JSON.stringify(value))
  })
  for (let offset = 0; offset < pages.length; offset += 100) {
    batch(pages.slice(offset, offset + 100))
    await yieldIO()
  }
  header(id, manifest)
}
async function save(id, manifest) {
  // No old full-book SELECT/Map; UPSERT handles unchanged rows in SQLite.
  await patch(id, manifest, manifest.pages)
  storage
    .open()
    .prepare('DELETE FROM book_pages WHERE book_id=? AND number>?')
    .run(id, manifest.pages.length)
}
function page(id, manifest, value) {
  const db = storage.open()
  db.transaction(() => {
    db.prepare(
      'INSERT INTO book_pages(book_id,number,data) VALUES (?,?,?) ON CONFLICT(book_id,number) DO UPDATE SET data=excluded.data'
    ).run(id, value.number, JSON.stringify(value))
    const { pages, ...header } = manifest
    db.prepare('UPDATE book_headers SET data=? WHERE id=?').run(
      JSON.stringify(header),
      id
    )
  })()
}
function remove(id) {
  const db = storage.open()
  db.transaction(() => {
    db.prepare('DELETE FROM book_pages WHERE book_id=?').run(id)
    db.prepare('DELETE FROM book_headers WHERE id=?').run(id)
    storage.remove('book-folders', id)
  })()
}
async function compact(id) {
  const db = storage.open()
  const row = db.prepare('SELECT data FROM book_headers WHERE id=?').get(id)
  if (!row || JSON.parse(row.data).compacted) return false
  const record = JSON.parse(row.data)
  const read = db.prepare(
    'SELECT number,data FROM book_pages WHERE book_id=? AND number>? ORDER BY number LIMIT 100'
  )
  const valid = (page, number) =>
    page.state === 'done' &&
    page.number === number &&
    /^\d+\.(jpg|jpeg|png|gif|webp|avif|bmp|tif|tiff|jxl)$/i.test(page.file) &&
    Number.isSafeInteger(page.bytes) &&
    page.bytes > 0
  let number = 0
  // Validate without holding a full manifest. Interrupted compaction remains readable.
  while (true) {
    const rows = read.all(id, number)
    if (!rows.length) break
    for (const row of rows)
      if (!valid(JSON.parse(row.data), ++number) || row.number !== number)
        return false
    await yieldIO()
  }
  if (!number) return false
  const count = number
  const put = db.prepare(
    'UPDATE book_pages SET data=? WHERE book_id=? AND number=?'
  )
  const batch = db.transaction((rows) => {
    for (const row of rows) {
      const { number, file, bytes } = JSON.parse(row.data)
      put.run(
        JSON.stringify({ number, file, bytes, state: 'done' }),
        id,
        number
      )
    }
  })
  number = 0
  while (number < count) {
    const rows = read.all(id, number)
    if (!rows.length) return false
    batch(rows)
    number = rows[rows.length - 1].number
    await yieldIO()
  }
  header(id, {
    version: 1,
    gid: record.gid,
    token: record.token,
    compacted: true,
  })
  return true
}
function first(id) {
  const row = storage
    .open()
    .prepare('SELECT data FROM book_pages WHERE book_id=? AND number=1')
    .get(id)
  return row ? JSON.parse(row.data) : null
}
module.exports = { load, save, patch, header, page, remove, compact, first }

// Imported pages remain invisible until the header/job are published together.
async function stageImport(id, pages) {
  const db = storage.open()
  const put = db.prepare(
    'INSERT INTO book_pages(book_id,number,data) VALUES (?,?,?)'
  )
  const batch = db.transaction((values) => {
    for (const value of values) put.run(id, value.number, JSON.stringify(value))
  })
  for (let offset = 0; offset < pages.length; offset += 100) {
    batch(pages.slice(offset, offset + 100))
    await new Promise((resolve) => setImmediate(resolve))
  }
}
function publishImport(id, header) {
  storage
    .open()
    .prepare('INSERT INTO book_headers(id,data) VALUES (?,?)')
    .run(id, JSON.stringify(header))
}
module.exports.stageImport = stageImport
module.exports.publishImport = publishImport

async function loadBatched(id) {
  const db = storage.open()
  const row = db.prepare('SELECT data FROM book_headers WHERE id=?').get(id)
  if (!row) return null
  const read = db.prepare(
    'SELECT number,data FROM book_pages WHERE book_id=? AND number>? ORDER BY number LIMIT 100'
  )
  const pages = []
  let number = 0
  while (true) {
    const rows = read.all(id, number)
    if (!rows.length) break
    for (const row of rows) pages.push(JSON.parse(row.data))
    number = rows[rows.length - 1].number
    await yieldIO()
  }
  return { ...JSON.parse(row.data), pages }
}
module.exports.loadBatched = loadBatched
