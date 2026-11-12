const pkg = require('./package.json')
const { i18n } = require('./next-i18next.config')
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})
const nextConfig = {
  basePath: '/ehentaiview',
  i18n,

  env: {
    VERSION: pkg.version,
    AUTHOR_NAME: pkg.author.name,
    AUTHOR_URL: pkg.author.url,
    REPOSITORY_URL: pkg.repository.url.replace(/\.git$/, ''),
    BUILDTIME: pkg.buildTime,
  },
}

module.exports = withBundleAnalyzer(nextConfig)
