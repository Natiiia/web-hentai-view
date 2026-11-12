import { cache } from 'swr'
import { useEffect } from 'react'

const MAX_BOOKS = 3
const MAX_IMAGES = 240
interface Resource {
  users: number
  book: string
  image: boolean
}
const resources = new Map<string, Resource>()
const books = new Map<string, number>()
const releasedReaders = new Set<string>()
export function retainReaderBook(book: string) { releasedReaders.delete(book) }
export function releaseReaderBook(book: string) { releasedReaders.add(book); prune() }
function prune() {
  for (const [key, item] of resources) {
    if (releasedReaders.has(item.book) && !item.users) {
      cache.delete(key)
      resources.delete(key)
    }
  }

  for (const book of releasedReaders) {
    if (![...resources.values()].some(item => item.book === book)) {
      releasedReaders.delete(book)
      books.delete(book)
    }
  }
  const activeBooks = new Set<string>()
  resources.forEach((item) => {
    if (item.users) activeBooks.add(item.book)
  })
  const inactive = [...books.keys()].filter((book) => !activeBooks.has(book))
  for (const book of inactive) {
    if (books.size <= MAX_BOOKS) break
    for (const [key, item] of resources) {
      if (item.book === book) {
        cache.delete(key)
        resources.delete(key)
      }
    }
    books.delete(book)
  }
  let images = [...resources.values()].filter((item) => item.image).length
  for (const [key, item] of resources) {
    if (images <= MAX_IMAGES) break
    if (item.image && !item.users) {
      cache.delete(key)
      resources.delete(key)
      images--
    }
  }
}
export function retainBookResource(book: string, key: string, image = false) {
  if (!key) return () => {}
  books.delete(book)
  books.set(book, Date.now())
  const item = resources.get(key) || { users: 0, book, image }
  item.users++
  resources.delete(key)
  resources.set(key, item)
  prune()
  return () => {
    item.users = Math.max(0, item.users - 1)
    prune()
  }
}
export function useBookResource(
  book: string,
  key: string | null,
  image = false
) {
  useEffect(
    () => (key ? retainBookResource(book, key, image) : undefined),
    [book, key, image]
  )
}

export async function withBookResource<T>(
  book: string,
  key: string,
  operation: () => Promise<T>
): Promise<T> {
  const release = retainBookResource(book, key, key.startsWith('http'))
  try {
    return await operation()
  } finally {
    release()
  }
}
