import React, { createContext, useContext, useMemo, useState } from 'react'
const Context = createContext<{ collapsed: boolean; setCollapsed: React.Dispatch<React.SetStateAction<boolean>> }>({ collapsed: false, setCollapsed: () => {} })
export const BubbleChromeProvider: React.FC = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false)
  const value = useMemo(() => ({ collapsed, setCollapsed }), [collapsed])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
export const useBubbleChrome = () => useContext(Context)
