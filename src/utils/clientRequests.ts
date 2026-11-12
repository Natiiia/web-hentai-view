import Axios, { AxiosRequestConfig } from 'axios'
import { axios } from '@/apis'
interface Request {
  users: number
  done: boolean
  cancel: () => void
  promise: Promise<unknown>
}
const pending = new Map<string, Request>()
export function sharedGet<T>(key: string, config: AxiosRequestConfig = {}) {
  let entry = pending.get(key)
  if (!entry) {
    const source = Axios.CancelToken.source()
    entry = {
      users: 0,
      done: false,
      cancel: () => source.cancel('No active consumers'),
      promise: Promise.resolve(),
    }
    const current = entry
    entry.promise = axios
      .get<T>(key, { timeout: 20000, ...config, cancelToken: source.token })
      .then((response) => response.data)
      .finally(() => {
        current.done = true
        if (pending.get(key) === current) pending.delete(key)
      })
    pending.set(key, entry)
  }
  entry.users++
  const current = entry
  let released = false
  return {
    promise: entry.promise as Promise<T>,
    release: () => {
      if (released) return
      released = true
      current.users--
      if (!current.users && !current.done) {
        if (pending.get(key) === current) pending.delete(key)
        current.cancel()
      }
    },
  }
}
