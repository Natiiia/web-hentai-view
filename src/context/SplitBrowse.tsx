import { LocalBook } from '@/components/LocalBookDetails'
import { createContext, useContext } from 'react'
export interface SelectedGallery {
  gid: string
  token: string
  title: string
  local?: LocalBook
}
export const SplitBrowseContext = createContext<{
  selected?: SelectedGallery
  open: (gallery: SelectedGallery) => void
  close: () => void
  registerTop: (callback: () => void) => () => void
} | null>(null)
export const useSplitBrowse = () => useContext(SplitBrowseContext)
