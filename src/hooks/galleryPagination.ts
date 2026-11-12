import type { GalleriesPage } from '@/interface/gallery'
import type { UseGalleryListOptions } from './useGalleryList'

export function getGalleryPageKey(
  options: UseGalleryListOptions,
  offset: number,
  previousPage: GalleriesPage | null
) {
  const { mode, f_search, favcat, filterRevision } = options
  if (offset > 0 && (mode === 'popular' || !previousPage?.next)) return null
  const params = new URLSearchParams()
  if (filterRevision !== undefined)
    params.set('filterRevision', String(filterRevision))
  if (offset > 0) params.set('next', previousPage!.next!)
  if (mode === 'index') params.set('f_search', f_search || '')
  if (mode === 'favorites') {
    params.set('favcat', favcat || 'all')
    params.set('sort', 'favorited-desc')
  }
  const endpoint = mode === 'index' ? 'gallery' : mode
  const query = params.toString()
  return `/ehentaiview/api/${endpoint}${query ? '?' + query : ''}`
}
