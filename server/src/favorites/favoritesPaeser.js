/** @param {Document} document */
function parseFavoritesSettingInfo(document) {
  const lists = document.querySelectorAll('.nosel .fp')
  const text = document.querySelector('p.ip')?.textContent || ''
  // A range's first number is not its total. Absence is unknown, not zero.
  const match = text.match(/\bof\s+([\d,]+)\s+(?:results?|galleries|favorites?)\b/i)
    || text.match(/\b([\d,]+)\s+(?:results?|galleries|favorites?)\s+found\b/i)
  const total = match ? Number(match[1].replace(/,/g, '')) : null
  const res = Array.from(lists).map((favNode, index) => {
    const raw = (favNode.children[0]?.textContent || '').trim().replace(/,/g, '')
    const count = /^\d+$/.test(raw) ? Number(raw) : null
    const favName = (favNode.children[2]?.textContent || '').trim()
    return { count, favName, index }
  })
  res.unshift({ favName: 'All', count: total, index: 'all' })
  return res
}
module.exports = { parseFavoritesSettingInfo }
