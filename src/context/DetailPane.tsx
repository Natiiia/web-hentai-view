import { createContext, useContext } from 'react'
export const DetailPaneContext = createContext<{
  panel: 'info' | 'comments' | null
  setPanel: (panel: 'info' | 'comments' | null) => void
} | null>(null)
export const useDetailPane = () => useContext(DetailPaneContext)
