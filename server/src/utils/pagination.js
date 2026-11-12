function getNextPage(document) {
  const link = document.querySelector(
    '#unext[href], #dnext[href], a[rel="next"][href]'
  )
  let nexturl = link && link.getAttribute('href')
  if (!nexturl) {
    for (const script of document.querySelectorAll('script')) {
      const match = script.textContent.match(/\bnexturl\s*=\s*["']([^"']*)["']/)
      if (match && match[1]) {
        nexturl = match[1]
        break
      }
    }
  }
  if (!nexturl) return { next: null, nexturl: null }
  try {
    const next = new URL(nexturl, 'https://e-hentai.org').searchParams.get(
      'next'
    )
    return next ? { next, nexturl } : { next: null, nexturl: null }
  } catch (_) {
    return { next: null, nexturl: null }
  }
}

function getRequestCursor(query) {
  if (
    query.next !== undefined &&
    (typeof query.next !== 'string' || !query.next)
  ) {
    throw new Error('Invalid pagination cursor')
  }
  if (Number(query.page) > 0 && !query.next) {
    throw new Error(
      'Pagination requires a next cursor. Please reload the page.'
    )
  }
  return query.next
}

module.exports = { getNextPage, getRequestCursor }
