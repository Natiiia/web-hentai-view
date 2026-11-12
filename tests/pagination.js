const assert = require('assert')
const http = require('http')
const Module = require('module')
const fs = require('fs')
const path = require('path')
const { JSDOM } = require('jsdom')
const {
  getNextPage,
  getRequestCursor,
} = require('../server/src/utils/pagination')

function document(html) {
  return new JSDOM(html).window.document
}
assert.deepStrictEqual(
  getNextPage(
    document('<a id="unext" href="/?next=123&amp;f_search=test">next</a>')
  ),
  {
    next: '123',
    nexturl: '/?next=123&f_search=test',
  }
)
assert.strictEqual(
  getNextPage(
    document('<script>var nexturl = "https://e-hentai.org/?next=456";</script>')
  ).next,
  '456'
)
assert.strictEqual(
  getNextPage(
    document('<script>var nexturl = "";</script><a id="unext">next</a>')
  ).next,
  null
)
assert.strictEqual(
  getNextPage(document('<a id="unext" href="javascript:void(0)">next</a>'))
    .next,
  null
)
assert.throws(() => getRequestCursor({ page: '2' }), /next cursor/)
assert.throws(() => getRequestCursor({ next: ['100', '200'] }), /Invalid/)

// Exercise the same key function used by SWR without needing a browser or React.
const source = path.resolve(__dirname, '../src/hooks/galleryPagination.ts')
const compiled = require('typescript').transpileModule(
  fs.readFileSync(source, 'utf8'),
  {
    compilerOptions: { module: require('typescript').ModuleKind.CommonJS },
  }
).outputText
const keyModule = new Module(source, module)
keyModule._compile(compiled, source)
const { getGalleryPageKey } = keyModule.exports
const options = { mode: 'index', f_search: 'a & b' }
assert.strictEqual(
  getGalleryPageKey(options, 0, null),
  '/ehentaiview/api/gallery?f_search=a+%26+b'
)
assert.strictEqual(
  getGalleryPageKey(options, 1, { list: [], next: '100' }),
  '/ehentaiview/api/gallery?next=100&f_search=a+%26+b'
)
assert.strictEqual(
  getGalleryPageKey(options, 2, { list: [{ gid: 1 }], next: null }),
  null
)
assert.strictEqual(
  getGalleryPageKey({ mode: 'popular' }, 1, { next: '100' }),
  null
)

function fixture(gid, next) {
  return `<table class="itg"><tbody><tr><th>header</th></tr>
    <tr><td class="cn">Manga</td><td id="posted_${gid}">2026-10-23</td>
    <td class="gl3c"><a href="https://e-hentai.org/g/${gid}/abcdef1234/"><span class="glink">Example</span></a>
    <div class="ir" style="background-position:0px -1px"></div>
    <div class="glthumb"><img src="https://example.invalid/thumb.jpg">12:34100 pages</div></td>
    <td class="gl4c"><a>example</a></td></tr><tr><td>non-gallery row</td></tr></tbody></table>
    ${
      next
        ? `<a id="unext" href="?next=${next}">next</a>`
        : '<a id="unext">next</a>'
    }`
}

// Stub only the upstream site. Exercise the real HTTP routes, caches, APIs and parser.
const upstreamCalls = []
require.cache[require.resolve('../server/src/axios')] = {
  exports: {
    get: async (url, config) => {
      const { next, f_search, favcat } = config.params
      upstreamCalls.push({
        url,
        next,
        f_search,
        favcat,
        cookie: config.headers.Cookie,
      })
      const base = f_search === 'other' ? 200 : 100
      const gid = next ? Number(next) : base + 1
      return {
        data: fixture(
          gid,
          next && Number(next) < base ? null : String(gid - 1)
        ),
      }
    },
  },
}
require('express-async-errors')
const app = require('express')()
app.use(require('cookie-parser')())
for (const [endpoint, router] of [
  ['gallery', 'gallery/galleryRouter'],
  ['favorites', 'favorites/favoritesRouter'],
  ['watched', 'watched/watchedRouter'],
])
  app.use('/api/' + endpoint, require('../server/src/' + router))
app.use((error, req, res, next) =>
  res.status(400).json({ error: error.message })
)

const server = app.listen(0, '127.0.0.1', async () => {
  function get(url, user = 'one') {
    return new Promise((resolve, reject) => {
      http
        .get(
          {
            hostname: '127.0.0.1',
            port: server.address().port,
            path: url,
            headers: { Cookie: `ipb_member_id=${user}; ipb_pass_hash=test` },
          },
          (res) => {
            let body = ''
            res.on('data', (chunk) => (body += chunk))
            res.on('end', () => {
              try {
                resolve(JSON.parse(body))
              } catch (error) {
                reject(error)
              }
            })
          }
        )
        .on('error', reject)
    })
  }
  try {
    for (const mode of ['index', 'favorites', 'watched']) {
      const opts = { mode }
      const firstKey = getGalleryPageKey(opts, 0, null)
      const first = await get(firstKey)
      assert.strictEqual(first.list.length, 1)
      assert.strictEqual(first.next, '100')
      const secondKey = getGalleryPageKey(opts, 1, first)
      const second = await get(secondKey)
      assert.strictEqual(second.next, '99')
      // Clear the cache to ensure the first page really gets fetched again.
      require('../server/src/cache').flushAll()
      await get(firstKey)
      await get('/api/gallery?f_search=other')
      const third = await get(getGalleryPageKey(opts, 2, second))
      assert.notStrictEqual(third.list[0].gid, second.list[0].gid)
      assert.strictEqual(third.list[0].gid, '99')
      assert.strictEqual(third.next, null)
      assert.strictEqual(getGalleryPageKey(opts, 3, third), null)
      const before = upstreamCalls.length
      await get(secondKey, 'two')
      assert.strictEqual(
        upstreamCalls.length,
        before + 1,
        'another user must not share cached responses'
      )
      await get(secondKey)
      const cached = upstreamCalls.length
      await get(secondKey)
      assert.strictEqual(
        upstreamCalls.length,
        cached,
        'the same user and cursor should use cache'
      )
      const legacy = await get(
        firstKey + (firstKey.includes('?') ? '&' : '?') + 'page=2'
      )
      assert.match(legacy.error, /next cursor/)
    }
    console.log(
      'PASS: cursor parsing, SWR keys, short pages, end of list, first-page refresh, search and user isolation, route caching'
    )
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  } finally {
    server.close()
  }
})
