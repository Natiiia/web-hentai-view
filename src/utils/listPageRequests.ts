import { axios } from '@/apis'
import type { GalleriesPage } from '@/interface/gallery'
interface Result {
  data: GalleriesPage
}
const pending = new Map<string, Promise<Result>>()
// Scope includes account, person and filter settings; settled requests are released.
export function requestListPage(url: string, scope: string): Promise<Result> {
  const key = JSON.stringify([scope, url])
  const existing = pending.get(key)
  if (existing) return existing
  const request = axios
    .get<GalleriesPage>(url, { timeout: 45000 })
    .finally(() => {
      if (pending.get(key) === request) pending.delete(key)
    })
  pending.set(key, request)
  return request
}
