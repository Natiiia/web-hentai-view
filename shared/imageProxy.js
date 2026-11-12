function localImageUrl(value) {
  return typeof value === 'string' && /^\/(?:api|static)\//.test(value)
    ? '/ehentaiview' + value
    : value
}
function imageProxyUrl(value) {
  if (typeof value !== 'string' || !value) return value
  const url = value.startsWith('//') ? 'https:' + value : value
  return /^https?:\/\//i.test(url)
    ? '/ehentaiview/api/gallery/proxy?url=' + encodeURIComponent(url)
    : localImageUrl(value)
}
function upstreamImageUrl(value) {
  if (!value || /^(?:data:|blob:|#|\/(?:ehentaiview\/)?api\/)/i.test(value))
    return localImageUrl(value)
  try {
    return imageProxyUrl(new URL(value, 'https://e-hentai.org').href)
  } catch (_) {
    return value
  }
}
function imageProxyStyle(style) {
  return style.replace(
    /url\(\s*(['"]?)(.*?)\1\s*\)/gi,
    (match, quote, value) => {
      const next = upstreamImageUrl(value)
      return next === value ? match : `url("${next}")`
    }
  )
}
module.exports = { imageProxyUrl, imageProxyStyle, upstreamImageUrl }
