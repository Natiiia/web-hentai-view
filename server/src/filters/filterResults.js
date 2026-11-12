const categories = require('../../../shared/gallery-categories.json')

function upstreamFilterParams(filters) {
  if (!filters) return {}
  const included = categories
    .filter((category) => filters.categories.includes(category.id))
    .reduce((mask, category) => mask | category.bit, 0)
  const params = { f_cats: 1023 ^ included }
  if (filters.minRating >= 2) {
    params.f_sr = 'on'
    params.f_srdd = Math.floor(filters.minRating)
  }
  return params
}

function matchesFilters(record, filters) {
  const category = String(record.category || '').replace(/_/g, ' ')
  const rating = Number(record.rating)
  return (
    filters.categories.includes(category) &&
    Number.isFinite(rating) &&
    rating >= filters.minRating &&
    rating <= filters.maxRating
  )
}

async function filteredPage(fetchPage, filters, initialCursor) {
  if (!filters.categories.length) {
    return {
      list: [],
      total: 0,
      next: null,
      nexturl: null,
      filterRevision: filters.revision,
    }
  }
  let cursor = initialCursor
  const seen = new Set()
  // Never crawl an unbounded number of upstream pages for a narrow range.
  for (let scanned = 0; scanned < 2; scanned++) {
    const page = await fetchPage(cursor)
    const list = page.list.filter((record) => matchesFilters(record, filters))
    const next = page.next || null
    const repeated = !!next && (next === cursor || seen.has(next))
    if (list.length || !next || repeated || scanned === 1) {
      return {
        ...page,
        list,
        total: list.length,
        next: repeated ? null : next,
        filterRevision: filters.revision,
        needsContinue: !list.length && !!next && !repeated,
      }
    }
    seen.add(next)
    cursor = next
  }
}
module.exports = { upstreamFilterParams, matchesFilters, filteredPage }
