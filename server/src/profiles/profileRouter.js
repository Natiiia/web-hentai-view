const express = require('express')
const { listProfiles, addProfile, deleteProfile, requireProfile, setThemeMode } = require('./profileStore')
const router = express.Router()
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.get('/', async (req, res) =>
  res.json({ error: false, profiles: await listProfiles() })
)
router.post('/', async (req, res) => {
  try {
    res.json({ error: false, profile: await addProfile(req.body.name) })
  } catch (error) {
    res.status(error.status || 500).json({
      error: true,
      message: error.status ? error.message : '添加失败，请重试',
    })
  }
})
router.put('/theme', requireProfile, async (req, res) => {
  try {
    res.json({ error: false, profile: await setThemeMode(req.viewerProfile.id, req.body.themeMode) })
  } catch (error) {
    res.status(error.status || 500).json({
      error: true, message: error.status ? error.message : '主题保存失败，请重试',
    })
  }
})
router.delete('/:id', async (req, res) => {
  try {
    await deleteProfile(req.params.id)
    await require('../filters/filterStore').deleteProfileData(req.params.id)
    await require('../positions/positionRouter').deleteProfileData(
      req.params.id
    )
    await require('../history/historyStore').deleteProfileData(req.params.id)
    res.json({ error: false })
  } catch (error) {
    res
      .status(error.status || 500)
      .json({ error: true, message: '删除失败，请刷新后重试' })
  }
})
module.exports = router
