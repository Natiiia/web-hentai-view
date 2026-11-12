import { loadImgRes } from '@/apis'
import { useEffect, useRef } from 'react'
import useSWR from 'swr'
import { useBookResource, withBookResource } from '@/utils/bookResourceCache'
import { sharedGet } from '@/utils/clientRequests'
function useComicItemImage(url: string | null, book: string) {
  useBookResource(book, url, true)
  const releases = useRef(new Map<string, Set<() => void>>())
  useEffect(() => {
    const scope = url
    return () => {
      if (!scope) return
      releases.current.get(scope)?.forEach((release) => release())
      releases.current.delete(scope)
    }
  }, [url])
  return useSWR(
    url,
    async (page: string) =>
      page.startsWith('/ehentaiview/api/downloads/')
        ? { url: page, retryURL: '', error: false }
        : withBookResource(book, page, async () => {
            const request = sharedGet<loadImgRes>(
              '/ehentaiview/api/gallery/loadImg?url=' + encodeURIComponent(page)
            )
            const consumers =
              releases.current.get(page) || new Set<() => void>()
            consumers.add(request.release)
            releases.current.set(page, consumers)
            try {
              const value = await request.promise
              if (value.error || !value.url)
                throw new Error('Image unavailable')
              return value
            } finally {
              consumers.delete(request.release)
              request.release()
            }
          }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
    }
  )
}
export default useComicItemImage
