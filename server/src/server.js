require('./utils/errorOnlyLogging')
const next = require('next')
const createProxyMiddleware =
  require('http-proxy-middleware').createProxyMiddleware
const devProxy = {
  '/ehentaiview/api': {
    target: 'http://localhost:8080', // 端口自己配置合适的
    changeOrigin: true,
    logLevel: 'error',
  },
}

const dev = process.env.NODE_ENV !== 'production'
const app = next({ dev })
const handle = app.getRequestHandler()

;(async () => {
  await app.prepare()

  const server = dev ? require('express')() : require('./app')
  if (dev && devProxy) {
    const cookieParser = require('cookie-parser')
    server.use(cookieParser())
    server.use('/ehentaiview', require('./localAuth').createLocalAuth())
    Object.keys(devProxy).forEach(function (context) {
      server.use(createProxyMiddleware(context, devProxy[context]))
    })
  }

  server.all('*', (req, res) => {
    handle(req, res)
  })

  if (dev) {
    server.listen(3000)
  }
})()
