const Cookie = require('jsdom').toughCookie.Cookie
const upstreamNames = new Set([
  'ipb_member_id',
  'ipb_pass_hash',
  'igneous',
  'ipb_session_id',
  'uconfig',
  'sk',
  'sl',
  'sp',
  'nw',
  'lv',
  'hath_perks',
])
function getCookieString(obj) {
  const arr = []
  Object.entries(obj).forEach(([key, value]) => {
    if (upstreamNames.has(key) && value !== undefined && value !== null)
      arr.push(`${key}=${value}`)
  })
  return arr.join('; ')
}

function parseCookieToJSON(arr = []) {
  const res = {}
  arr.forEach((cookieString) => {
    const cookie = Cookie.parse(cookieString)
    res[cookie.key] = cookie.value
  })
  return res
}

module.exports = { getCookieString, parseCookieToJSON }
