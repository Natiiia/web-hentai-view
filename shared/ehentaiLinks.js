const EHENTAI_ORIGIN = 'https://e-hentai.org'
const EHENTAI_SETTINGS = EHENTAI_ORIGIN + '/uconfig.php'
const EHENTAI_TAGS = EHENTAI_ORIGIN + '/mytags'
function ehentaiGalleryUrl(gid, token) {
  return `${EHENTAI_ORIGIN}/g/${encodeURIComponent(
    String(gid)
  )}/${encodeURIComponent(String(token))}/`
}
module.exports = {
  EHENTAI_ORIGIN,
  EHENTAI_SETTINGS,
  EHENTAI_TAGS,
  ehentaiGalleryUrl,
}
