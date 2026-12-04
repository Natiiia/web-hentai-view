import { eInk } from './eInk'
import { alpha, Theme } from '@mui/material/styles'
export const BUBBLE_SIZE = 46
export const BUBBLE_CONTROL_SIZE = 40
export const BUBBLE_RADIUS = '24px'
// Nested highlights follow the panel's 8px inset: 24 - 8 = 16.
export const BUBBLE_ITEM_RADIUS = '16px'
export const bubbleMotion = {
  enter: 180,
  exit: 140,
  press: 120,
  reduced: 100,
  drawerEnter: 240,
  drawerExit: 180,
}
export const bubbleEase = 'cubic-bezier(0.23, 1, 0.32, 1)'
export const glassTypography = {
  fontOpticalSizing: 'auto',
  WebkitFontSmoothing: 'antialiased',
  textRendering: 'optimizeLegibility',
  letterSpacing: '0.005em',
} as const

// Larger surfaces have a thicker material; the blur stays static while moving.
export const glassSurface = (
  theme: Theme,
  level: 'floating' | 'panel' = 'floating'
) => {
  const mono = theme.monochrome
  const dark = theme.palette.mode === 'dark'
  const panel = level === 'panel'
  const blur = panel ? 24 : 20
  return {
    ...glassTypography,
    '& .MuiButton-root:not([data-bubble-choice="chinese"]), & .MuiIconButton-root:not([data-bubble-choice="chinese"]), & .MuiMenuItem-root': {
      border: '0 !important',
      '&:not(.Mui-focusVisible)': { outline: 'none !important' },
    },
    color: theme.palette.text.primary,
    backgroundColor: theme.eInk ? eInk.surface : mono
      ? (dark ? (panel ? 'rgba(32,32,32,0.66)' : 'rgba(255,255,255,0.10)') : (panel ? 'rgba(236,236,236,0.66)' : 'rgba(245,245,245,0.42)'))
      : dark
      ? alpha(panel ? '#202020' : '#ffffff', panel ? 0.66 : 0.1)
      : alpha('#f7f7f7', panel ? 0.66 : 0.42),
    backgroundImage: theme.eInk || mono ? 'none' : `linear-gradient(160deg, ${alpha('#ffffff', dark ? 0.025 : 0.12)}, transparent 65%)`,
    backdropFilter: theme.eInk ? 'none' : `blur(${blur}px) saturate(150%)`,
    WebkitBackdropFilter: theme.eInk ? 'none' : `blur(${blur}px) saturate(150%)`,
    border: theme.eInk ? `1px solid ${eInk.border}` : mono ? `1px solid ${dark ? '#FFFFFF30' : '#BCBCBC80'}` : `1px solid ${alpha(dark ? '#ffffff' : '#666666', dark ? 0.18 : 0.14)}`,
    boxShadow: theme.eInk || mono ? 'none' : `0 2px 6px ${alpha('#000000', dark ? 0.12 : 0.025)}, 0 8px 24px ${alpha('#000000', dark ? 0.16 : 0.055)}`,
    '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))':
      {
        backgroundColor: theme.palette.background.paper,
        backgroundImage: 'none',
      },
    '@media (prefers-reduced-transparency: reduce)': {
      backgroundColor: theme.palette.background.paper,
      backgroundImage: 'none',
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    },
    '@media (prefers-contrast: more)': {
      backgroundColor: theme.palette.background.paper,
      backgroundImage: 'none',
      borderColor: theme.palette.text.primary,
      boxShadow: 'none',
    },
  }
}

// Large light surfaces need an edge against white, without dimming the page.
export const glassDialogSurface = (theme: Theme) => ({
  ...glassSurface(theme, 'panel'),
})

export const bubbleButton = (theme: Theme) => ({
  ...glassSurface(theme),
  width: BUBBLE_SIZE,
  height: BUBBLE_SIZE,
  minWidth: BUBBLE_SIZE,
  minHeight: BUBBLE_SIZE,
  boxSizing: 'border-box' as const,
  borderRadius: '50%',
  padding: 0,
  color: theme.palette.text.secondary,
  touchAction: 'manipulation' as const,
  WebkitTapHighlightColor: 'transparent',
  '& svg': { fontSize: 22 },
  transition: `background-color ${bubbleMotion.press}ms ease`,
  '&:active': { backgroundColor: theme.palette.action.selected },
  '&.Mui-focusVisible': {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: -3,
  },
  '@media (hover: hover) and (pointer: fine)': {
    '&:hover': { backgroundColor: theme.palette.action.hover },
  },

})
export const bubbleToolbar = (theme: Theme) => ({
  ...glassSurface(theme),
  display: 'grid',
  gridAutoFlow: 'column',
  gridAutoColumns: '40px',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 0,
  height: BUBBLE_SIZE,
  boxSizing: 'border-box' as const,
  flexShrink: 0,
  padding: '2px',
  borderRadius: BUBBLE_RADIUS,
  transition: `opacity ${bubbleMotion.exit}ms ${bubbleEase}`,
  '& .MuiIconButton-root, & .MuiButton-root': {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: '0 0 40px',
    maxWidth: BUBBLE_CONTROL_SIZE,
    boxSizing: 'border-box',
    width: BUBBLE_CONTROL_SIZE,
    minWidth: BUBBLE_CONTROL_SIZE,
    height: BUBBLE_CONTROL_SIZE,
    minHeight: BUBBLE_CONTROL_SIZE,
    padding: 0,
    margin: 0,
    borderRadius: '50%',
    boxShadow: 'none',
    backgroundColor: 'transparent',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    transition: `background-color ${bubbleMotion.press}ms ease`,
    '&:active': {
      backgroundColor: alpha(theme.palette.primary.main, 0.08),
    },
    '&.Mui-focusVisible': {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -3,
    },
    '@media (hover: hover) and (pointer: fine)': {
      '&:hover': { backgroundColor: alpha(theme.palette.primary.main, 0.06) },
    },
    '@media (prefers-reduced-motion: reduce)': {
      transition: 'background-color 100ms ease',
      '&:active': { transform: 'none' },
    },
    '& .MuiSvgIcon-root': { fontSize: 22 },
  },
  '& [data-bubble-actions]': { display: 'contents' },
  '& .MuiButton-root:not([data-bubble-choice="chinese"]), & .MuiIconButton-root:not([data-bubble-choice="chinese"])': {
    background: 'transparent !important',
    backgroundImage: 'none !important',
    border: '0 !important',
    boxShadow: 'none !important',
    backdropFilter: 'none !important',
    WebkitBackdropFilter: 'none !important',
    '&:hover, &:active, &.Mui-disabled': { background: 'transparent !important' },
  },
  '& .MuiButton-startIcon, & .MuiButton-endIcon': {
    margin: '0 !important',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    '& svg': { width: 22, height: 22, fontSize: '22px !important' },
  },
  '& .mobile-control-label': { display: 'none' },
  '& [data-bubble-action="sync"]': {
    color: theme.monochrome ? theme.palette.text.primary : theme.palette.mode === 'dark' ? '#8fc8eb' : '#5189C2',
  },
  '& [data-bubble-action="upload"]': {
    color: theme.monochrome ? theme.palette.text.primary : theme.palette.mode === 'dark' ? '#efb276' : '#DE7931',
  },
  '& .Mui-disabled': { color: theme.palette.text.disabled },
})

// Both states remain mounted so reversal continues from the current presentation.
export const bubbleVisibility = (
  visible: boolean,
  instant = false,
  hiddenTransform = 'translateX(6px)'
) => {
  const duration = visible ? bubbleMotion.enter : bubbleMotion.exit
  return {
    visibility: visible ? ('visible' as const) : ('hidden' as const),
    opacity: visible ? 1 : 0,
    transformOrigin: 'right center',
    transform: visible ? 'none' : hiddenTransform,
    transition: instant
      ? 'none'
      : `opacity ${duration}ms ${bubbleEase}, transform ${duration}ms ${bubbleEase}, visibility 0s ${bubbleEase} ${
          visible ? 0 : duration
        }ms`,
    '@media (prefers-reduced-motion: reduce)': {
      transform: 'none',
      transition: instant
        ? 'none'
        : `opacity ${
            bubbleMotion.reduced
          }ms ${bubbleEase}, visibility 0s ${bubbleEase} ${
            visible ? 0 : bubbleMotion.reduced
          }ms`,
    },
  }
}

// Long scrolling lists use the same neutral surface without a viewport-sized blur layer.
export const listSurface = (theme: Theme) => ({
  ...glassSurface(theme, 'panel'),
  backdropFilter: 'none',
  WebkitBackdropFilter: 'none',
  boxShadow: 'none',
  borderRadius: BUBBLE_RADIUS,
  boxSizing: 'border-box' as const,
  '& > .MuiListItem-root, & > .MuiListItem-container': {
    borderBottom: `1px solid ${theme.palette.divider}`,
    borderRadius: 0,
    '&:last-child': { borderBottom: 0 },
  },
  '& .MuiListSubheader-root': {
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.secondary,
    fontWeight: 500,
  },
})

// Detail hierarchy: quiet card, lighter chips, deeper preview placeholders.
export const detailSurface = (theme: Theme) => ({
  ...listSurface(theme),
  backgroundImage: 'none',
  backgroundColor: theme.eInk ? eInk.surface : theme.palette.mode === 'dark' ? '#1C1C1C' : '#ECECEC',
})
