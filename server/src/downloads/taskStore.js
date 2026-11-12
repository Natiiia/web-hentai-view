const storage = require('../storage/database')
const valid = require('../storage/validateDownloadJob')

function all() {
  return storage
    .open()
    .prepare('SELECT data FROM download_jobs')
    .all()
    .map((row) => JSON.parse(row.data))
}
function save(jobs) {
  const database = storage.open()
  const statement = database.prepare(
    'INSERT INTO download_jobs(key,id,account,created_at,data) VALUES (?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data, account=excluded.account, created_at=excluded.created_at'
  )
  database.transaction(() => {
    for (const job of jobs) {
      valid(job)
      statement.run(
        job.key,
        job.id,
        String(job.account),
        job.createdAt || 0,
        JSON.stringify(job)
      )
    }
  })()
}
function remove(key) {
  storage.open().prepare('DELETE FROM download_jobs WHERE key=?').run(key)
}
function list(account, offset) {
  const database = storage.open()
  return {
    jobs: database
      .prepare(
        'SELECT data FROM download_jobs WHERE account=? ORDER BY created_at DESC, id DESC LIMIT 50 OFFSET ?'
      )
      .all(String(account), offset)
      .map((row) => JSON.parse(row.data)),
    total: database
      .prepare('SELECT COUNT(*) AS total FROM download_jobs WHERE account=?')
      .get(String(account)).total,
  }
}
function locate(account, id) {
  const database = storage.open()
  const row = database
    .prepare(
      'SELECT created_at, id FROM download_jobs WHERE account=? AND id=?'
    )
    .get(String(account), id)
  if (!row) return { found: false, offset: 0 }
  const { count } = database
    .prepare(
      'SELECT COUNT(*) AS count FROM download_jobs WHERE account=? AND (created_at>? OR (created_at=? AND id>?))'
    )
    .get(String(account), row.created_at, row.created_at, row.id)
  return { found: true, index: count, offset: Math.floor(count / 50) * 50 }
}
module.exports = { all, save, remove, list, locate }
