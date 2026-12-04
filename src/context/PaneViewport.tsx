import { createContext, RefObject, useContext } from 'react'
// Only the wide list pane provides this; phones continue using window scrolling.
export const PaneViewportContext = createContext<RefObject<HTMLDivElement> | null>(null)
export const usePaneViewport = () => useContext(PaneViewportContext)
