import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { axios } from '@/apis'
import { profileId, profileStorageKey } from '@/utils/viewerProfile'
export default function useSearchHistory() {
  const id = profileId()
  const [saveError, setSaveError] = useState('')
  const { data, error, mutate } = useSWR<{ searches: string[] }>(
    `/ehentaiview/api/reading-history/searches?viewer=${encodeURIComponent(
      id
    )}`,
    async (url) => {
      const response = await axios.get(url, { timeout: 10000 })
      if (response.data.error) throw new Error('读取检索记录失败')
      return response.data
    },
    { revalidateOnFocus: true, errorRetryCount: 1 }
  )
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const key = `search-history-migrated:${id}`
        if (localStorage.getItem(key)) return
        const value = JSON.parse(
          localStorage.getItem(profileStorageKey('search_histories')) || '[]'
        )
        const queries = Array.isArray(value)
          ? value
              .filter(
                (item) =>
                  typeof item === 'string' &&
                  item.trim() &&
                  item.trim().length <= 2000
              )
              .slice(0, 100)
          : []
        for (let offset = 0; offset < queries.length; offset += 5)
          await axios.post('/ehentaiview/api/reading-history/searches/import', {
            queries: queries.slice(offset, offset + 5),
          })
        localStorage.setItem(key, '1')
        localStorage.removeItem(profileStorageKey('search_histories'))
        if (active) await mutate()
      } catch (_) {
        /* Keep unimported local records available for the next attempt. */
      }
    })()
    return () => {
      active = false
    }
  }, [id, mutate])
  const add = async (query: string) => {
    try {
      const response = await axios.post(
        '/ehentaiview/api/reading-history/searches',
        { query },
        { timeout: 10000 }
      )
      await mutate(response.data, false)
      setSaveError('')
    } catch (_) {
      setSaveError('检索记录保存失败，请重试')
      throw new Error('Search history save failed')
    }
  }
  const remove = async (query: string) => {
    try {
      const response = await axios.delete(
        '/ehentaiview/api/reading-history/searches',
        {
          data: { query },
          timeout: 10000,
        }
      )
      await mutate(response.data, false)
      setSaveError('')
    } catch (_) {
      setSaveError('检索记录删除失败，请重试')
    }
  }
  return {
    searches: data?.searches || [],
    ready: !!data,
    error: saveError || (error ? '读取服务器检索记录失败' : ''),
    add,
    remove,
    refresh: mutate,
  }
}
