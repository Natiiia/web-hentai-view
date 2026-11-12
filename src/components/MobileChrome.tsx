import React, { useState } from 'react'
import { useRouter } from 'next/router'
import { Box } from '@mui/material'
import MobileNavigation from './MobileNavigation'
import MobileSearchBubble from './MobileSearchBubble'
import FloatingBubbleBar from './FloatingBubbleBar'
import { bubbleToolbar } from './mobileGlass'
export default function MobileChrome({
  actions,
  searchChinese,
  back,
  leading,
  notification,
}: {
  actions?: React.ReactNode
  searchChinese?: boolean
  back?: React.ReactNode
  leading?: React.ReactNode
  notification?: React.ReactNode
}) {
  const [navigationOpen, setNavigationOpen] = useState(false)
  const router = useRouter()
  const searchOpen =
    router.pathname === '/search' || router.pathname === '/result'
  return (
    <FloatingBubbleBar locked={navigationOpen}>
      {back}
      {leading}
      {notification}
      {searchOpen && <MobileSearchBubble chinese={searchChinese} />}
      <Box
        data-bubble-primary
        sx={(theme) => ({
          ...bubbleToolbar(theme),
          pointerEvents: 'auto',
          opacity: navigationOpen ? 0 : 1,
          '& > .MuiBox-root': { display: 'contents' },
          '& #mobile-navigation-trigger': { color: 'primary.main' },
          '& [aria-pressed="true"]': {
            color: 'primary.main',
            backgroundColor: 'action.selected',
          },
          '& .Mui-disabled': { opacity: 0.4 },
        })}
      >
        {actions}
        <MobileNavigation onOpenChange={setNavigationOpen} />
      </Box>
    </FloatingBubbleBar>
  )
}
