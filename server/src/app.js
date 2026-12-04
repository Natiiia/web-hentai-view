require('./utils/errorOnlyLogging')
const express = require('express')
const bodyParser = require('body-parser')
require('express-async-errors')
const cookieParser = require('cookie-parser')
const app = express()
const server = express()
server.use('/ehentaiview', app)
const listEndpoints = require('express-list-endpoints')

app.use(bodyParser.urlencoded({ extended: false }))

app.use('/api/downloads/uploads', bodyParser.json({ limit: '2mb' }))
app.use(bodyParser.json())

app.use(cookieParser())
app.use(require('./localAuth').createLocalAuth())

app.use((req, res, next) => {
  // if no login, api will return error
  if (
    req.url.startsWith('/api/') &&
    !req.url.startsWith('/api/user') &&
    !req.url.startsWith('/api/profiles') &&
    !req.url.startsWith('/api/proxies') &&
    !req.url.startsWith('/api/reading-history')
  ) {
    if (req.cookies && !req.cookies.ipb_member_id) {
      return res.json({ error: true, message: 'No login' })
    }
  }
  next()
})
app.get('/api', async (req, res) => {
  res.send(
    `<pre>${JSON.stringify(
      listEndpoints(app).map((route) => ({
        ...route,
        path: '/ehentaiview' + route.path,
      })),
      null,
      2
    )}</pre>`
  )
})

app.use('/api/reading-history', require('./history/historyRouter'))
app.use('/api/downloads', require('./downloads/router'))

app.use('/api/proxies', require('./proxies/router'))
app.use('/api/profiles', require('./profiles/profileRouter'))
const { requireProfile } = require('./profiles/profileStore')
app.use(['/api/filters', '/api/list-position'], requireProfile)
app.use(
  ['/api/gallery', '/api/watched', '/api/favorites', '/api/popular'],
  (req, res, next) => {
    // Only filtered list endpoints use personal state. Images and gallery details
    // share the upstream account, and native <img> requests cannot send our header.
    if (req.path === '/' || req.path === '')
      return requireProfile(req, res, next)
    next()
  }
)

app.use('/api/list-position', require('./positions/positionRouter'))

app.use('/api/filters', require('./filters/filterRouter'))

app.use('/api/gallery', require('./gallery/galleryRouter'))
app.use('/api/popular', require('./popular/popularRouter'))
app.use('/api/watched', require('./watched/watchedRouter'))
app.use('/api/favorites', require('./favorites/favoritesRouter'))
app.use('/api/user', require('./user/userRouter'))

app.use((err, req, res, next) => {
  console.error(err)
  if (err.message === 'Request failed with status code 302') {
    err.message = 'no login'
  }
  res.status(200).send({ error: true, message: err.message })
})

const PORT = process.env.PORT || 8080
server.listen(PORT, () => {
  require('./downloads/jobs').start()
  require('./downloads/uploads').start()
})

module.exports = server
