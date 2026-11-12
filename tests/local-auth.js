const assert = require('assert')
const { createLocalAuth } = require('../server/src/localAuth')

const cookies = { ipb_member_id: 'test-member', ipb_pass_hash: 'test-hash' }
const localAuth = createLocalAuth(cookies)
let called = 0
const next = () => called++
const request = {
  path: '/api/gallery',
  cookies: { theme: 'dark', ipb_member_id: 'old' },
}
localAuth(request, {}, next)
assert.strictEqual(called, 1)
assert.deepStrictEqual(request.cookies, { theme: 'dark', ...cookies })
assert.strictEqual(request.cookies.igneous, undefined)

for (const [url, expected] of [
  ['/signin', '/ehentaiview/'],
  ['/zh-CN/signin', '/ehentaiview/zh-CN/'],
  ['/en/signin/', '/ehentaiview/en/'],
]) {
  let redirect
  localAuth({ path: url }, { redirect: (target) => (redirect = target) }, next)
  assert.strictEqual(redirect, expected)
}

const disabled = { path: '/api/gallery', cookies: {} }
createLocalAuth(null)(disabled, {}, next)
assert.deepStrictEqual(disabled.cookies, {})

const page = { path: '/', cookies: {} }
localAuth(page, {}, next)
assert.deepStrictEqual(
  page.cookies,
  {},
  'private cookies must stay on the server API path'
)
console.log(
  'PASS: local authentication, homepage redirects, disabled override and server-only cookies'
)
