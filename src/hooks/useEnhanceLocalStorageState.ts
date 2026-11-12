import { profileStorageKey } from '@/utils/viewerProfile'
import { useEffect, useState } from 'react'

const isBrowser = typeof window !== 'undefined'
function useEnhanceLocalStorageState<T>(key: string, defaultValue: T) {
  key = profileStorageKey(key)
  const [state, setState] = useState<T>(() => {
    if (isBrowser) {
      try {
        const local = localStorage.getItem(key)
        return local ? JSON.parse(local) : defaultValue
      } catch (_) {
        return defaultValue
      }
    } else return defaultValue
  })

  useEffect(() => {
    if (state) {
      try {
        window.localStorage.setItem(key, JSON.stringify(state))
      } catch (_) {}
    }
  }, [state, key])

  return [state, setState] as const
}
export default useEnhanceLocalStorageState
