import { Detailpage } from '@/interface/gallery'
import { useEffect, useRef } from 'react'
import useSWR from 'swr'
import { useBookResource, withBookResource } from '@/utils/bookResourceCache'
import { sharedGet } from '@/utils/clientRequests'
export default function useGallery({ url }: { [k: string]: string }) {
  const key = '/ehentaiview/api/gallery' + url
  useBookResource(url, key)
  const releases = useRef(new Map<string, Set<() => void>>())
  useEffect(() => {
    const scope = key
    return () => {
      if (!scope) return
      releases.current.get(scope)?.forEach((release) => release())
      releases.current.delete(scope)
    }
  }, [key])
  return useSWR(
    key,
    async () =>
      withBookResource(url, key, async () => {
        const request = sharedGet<Detailpage>(key)
        const consumers = releases.current.get(key) || new Set<() => void>()
        consumers.add(request.release)
        releases.current.set(key, consumers)
        try {
          const value = await request.promise
          if (value.error) throw new Error('Detail unavailable')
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
