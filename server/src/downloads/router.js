const router = require('express').Router()
const jobs = require('./jobs')
// Native image elements use the shared account cookie; no local identity goes upstream.
router.get('/:gid/:token/cover', async (req, res) => {
  try {
    const filename = await jobs.coverFile(
      req.cookies.ipb_member_id,
      req.params.gid,
      req.params.token
    )
    res.set('Cache-Control', 'private, max-age=86400')
    res.sendFile(filename, { dotfiles: 'allow', maxAge: '1d' })
  } catch (_) {
    res.status(404).end()
  }
})
router.get('/:gid/:token/image/:number', async (req, res) => {
  const number = Number(req.params.number)
  if (!Number.isSafeInteger(number) || number < 1) return res.status(400).end()
  try {
    res.sendFile(
      await jobs.localFile(
        req.cookies.ipb_member_id,
        req.params.gid,
        req.params.token,
        number
      )
    )
  } catch (_) {
    res.status(404).end()
  }
})
router.use(require('../profiles/profileStore').requireProfile)
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.param('gid', (req, res, next, value) =>
  /^\d+$/.test(value)
    ? next()
    : res.status(400).json({ error: true, message: '无效作品编号' })
)
router.param('token', (req, res, next, value) =>
  /^[a-z0-9]{6,80}$/i.test(value)
    ? next()
    : res.status(400).json({ error: true, message: '无效作品标识' })
)
const uploads = require('./uploads')
function uploadRoute(operation) {
  return async (req, res) => {
    try {
      res.json(await operation(req))
    } catch (error) {
      if (!res.destroyed)
        res
          .status(error.status || 400)
          .json({ error: true, message: error.message || '上传失败' })
    }
  }
}
router.post(
  '/uploads',
  uploadRoute((req) =>
    uploads.create(req.cookies.ipb_member_id, req.viewerProfile.id, req.body)
  )
)
router.put(
  '/uploads/:id/pages/:number',
  uploadRoute((req) =>
    uploads.page(
      req.params.id,
      req.cookies.ipb_member_id,
      req.viewerProfile.id,
      Number(req.params.number),
      req
    )
  )
)
router.post(
  '/uploads/:id/finish',
  uploadRoute(async (req) => ({
    job: await uploads.finish(
      req.params.id,
      req.cookies.ipb_member_id,
      req.viewerProfile.id
    ),
  }))
)
router.delete(
  '/uploads/:id',
  uploadRoute(async (req) => {
    await uploads.cancel(
      req.params.id,
      req.cookies.ipb_member_id,
      req.viewerProfile.id
    )
    return { success: true }
  })
)
router.post(
  '/sync',
  uploadRoute((req) => jobs.syncLibrary(req.cookies.ipb_member_id))
)
router.get('/locate', (req, res) => {
  if (typeof req.query.id !== 'string' || !/^[a-f0-9]{32}$/i.test(req.query.id))
    return res.status(400).json({ error: true, message: '无效下载标识' })
  try {
    res.json(
      require('./taskStore').locate(req.cookies.ipb_member_id, req.query.id)
    )
  } catch (_) {
    res.status(500).json({ error: true, message: '读取下载定位失败' })
  }
})
router.get('/', async (req, res) => {
  const offset = Number(req.query.offset || 0)
  if (!Number.isSafeInteger(offset) || offset < 0)
    return res.status(400).json({ error: true, message: '无效分页' })
  try {
    res.json(await jobs.listJobs(req.cookies.ipb_member_id, offset))
  } catch (_) {
    res.status(500).json({ error: true, message: '读取下载列表失败' })
  }
})
router.get('/:gid/:token', async (req, res) => {
  try {
    res.json({
      job: await jobs.getJob(
        req.cookies.ipb_member_id,
        req.params.gid,
        req.params.token
      ),
    })
  } catch (_) {
    res.status(500).json({ error: true, message: '读取下载任务失败' })
  }
})
router.delete('/:gid/:token', async (req, res) => {
  try {
    await jobs.removeJob(
      req.cookies.ipb_member_id,
      req.params.gid,
      req.params.token
    )
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: true, message: error.message || '删除失败' })
  }
})
router.post('/:gid/:token/pages/:number/retry', async (req, res) => {
  try {
    res.json(await jobs.retryLocalPage(req.cookies.ipb_member_id, req.params.gid, req.params.token, Number(req.params.number)))
  } catch (error) {
    res.status(error.status || 400).json({ error: true, message: error.message || '单页下载失败' })
  }
})
router.post('/:gid/:token/control', async (req, res) => {
  try {
    res.json({
      job: await jobs.controlJob(
        req.cookies.ipb_member_id,
        req.params.gid,
        req.params.token,
        req.body.action
      ),
    })
  } catch (error) {
    res
      .status(error.status || 400)
      .json({ error: true, message: error.message || '下载操作失败' })
  }
})
router.post('/:gid/:token', async (req, res) => {
  try {
    res.status(202).json({
      job: await jobs.enqueue(
        req.cookies.ipb_member_id,
        req.params.gid,
        req.params.token,
        req.body
      ),
    })
  } catch (error) {
    res
      .status(500)
      .json({ error: true, message: error.message || '保存下载任务失败' })
  }
})
module.exports = router
