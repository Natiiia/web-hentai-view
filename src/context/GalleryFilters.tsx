import { profileId } from '@/utils/viewerProfile'
import { axios } from '@/apis'
import categories from '../../shared/gallery-categories.json'
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
} from 'react'
import useSWR from 'swr'

export interface GalleryFilters {
  profileId: string
  accountId: string
  minRating: number
  maxRating: number
  categories: string[]
  revision: number
  updatedAt: string | null
}
export type FilterDraft = Pick<
  GalleryFilters,
  'minRating' | 'maxRating' | 'categories'
>
const DEFAULTS: GalleryFilters = {
  profileId: '',
  accountId: '',
  minRating: 0,
  maxRating: 5,
  categories: categories.map((category) => category.id),
  revision: 0,
  updatedAt: null,
}
interface FilterContextValue {
  settings: GalleryFilters
  ready: boolean
  error?: Error
  refresh: () => Promise<unknown>
  accept: (settings: GalleryFilters) => void
  save: (draft: FilterDraft, revision: number) => Promise<GalleryFilters>
}
const Context = createContext<FilterContextValue | null>(null)

export const GalleryFiltersProvider: React.FC = ({ children }) => {
  const { data, error, mutate } = useSWR<GalleryFilters>(
    `/ehentaiview/api/filters?viewer=${encodeURIComponent(profileId())}`,
    async (url) => {
      const response = await axios.get(url, { timeout: 12000 })
      if (response.data.error) throw new Error(response.data.message)
      return response.data.settings
    },
    {
      refreshInterval: 30000,
      refreshWhenHidden: false,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 2000,
      errorRetryCount: 1,
    }
  )
  const accept = useCallback(
    (settings: GalleryFilters) => {
      void mutate(settings, false)
    },
    [mutate]
  )
  const refresh = useCallback(() => mutate(), [mutate])
  const save = useCallback(
    async (draft: FilterDraft, revision: number) => {
      const response = await axios.put(
        '/ehentaiview/api/filters',
        { ...draft, expectedRevision: revision },
        { timeout: 12000 }
      )
      if (response.data.error) throw new Error(response.data.message)
      const settings: GalleryFilters = response.data.settings
      await mutate(settings, false)
      return settings
    },
    [mutate]
  )

  useEffect(() => {
    const onAuthentication = () => {
      void mutate(undefined, false).then(() => mutate())
    }
    window.addEventListener('gallery-auth-changed', onAuthentication)
    return () =>
      window.removeEventListener('gallery-auth-changed', onAuthentication)
  }, [mutate])

  const value = useMemo(
    () => ({
      settings: data || DEFAULTS,
      ready: !!data,
      error,
      refresh,
      accept,
      save,
    }),
    [data, error, refresh, accept, save]
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useGalleryFilters() {
  const context = useContext(Context)
  if (!context) throw new Error('Missing gallery filter provider')
  return context
}
