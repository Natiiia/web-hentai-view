// E-Hentai expects language tags inside f_search, alongside the user's terms.
export function withChinese(query: string, selected: boolean) {
  const text = query.trim()
  if (
    !selected ||
    /(?:^|\s)(?:language|lang|l):(?:chinese\$?|"chinese\$?")(?=\s|$)/i.test(
      text
    )
  )
    return text
  return [text, 'language:chinese$'].filter(Boolean).join(' ')
}
export function exactTagQuery(tag: string) {
  const match = tag.match(/^([a-z]+):([^"\n]+)$/i)
  if (!match) return tag
  if (match[1].toLowerCase() === 'uploader') return `uploader:"${match[2]}"`
  return `${match[1]}:"${match[2].replace(/\$$/, '')}$"`
}
