import { eInk as ink } from './components/eInk'
import { BUBBLE_RADIUS, glassSurface } from './components/mobileGlass'
import { useMediaQuery } from '@mui/material'
import {
  createTheme,
  StyledEngineProvider,
  Theme,
  ThemeProvider as MuiThemeProvider,
} from '@mui/material/styles'
import React, {
  createContext,
  FC,
  Reducer,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useCallback,
  useRef,
} from 'react'
declare module '@mui/styles/defaultTheme' {
  interface DefaultTheme extends Theme {}
}

declare module '@mui/material/styles' {
  interface Theme { monochrome?: boolean; eInk?: boolean }
  interface ThemeOptions { monochrome?: boolean; eInk?: boolean }
}
export type ThemeMode = 'light' | 'mono-light' | 'mono-dark' | 'e-ink'
export const normalizeThemeMode = (value?: string): ThemeMode =>
  value === 'e-ink' ? 'e-ink' : value === 'dark' || value === 'mono-dark' ? 'mono-dark' : value === 'light' ? 'light' : 'mono-light'
export const DispatchContext = createContext<React.Dispatch<Action>>(() => {})
const DEVICE_THEME_KEY = 'ehv-device-theme'
const ModeContext = createContext<ThemeMode>('mono-light')
const InitializeThemeContext = createContext<(legacy?: string) => void>(() => {})
export const useCurrentThemeMode = () => useContext(ModeContext)
export const useInitializeDeviceTheme = () => useContext(InitializeThemeContext)
export const IsMobile = createContext<boolean | null>(null)
export type Action = { type: 'CHANGE'; payload: any }
export interface InitialThemeOptionsProps {
  paletteType: ThemeMode
}
const InitialThemeOptions: InitialThemeOptionsProps = {
  paletteType: 'mono-light',
}

const ThemeProvider: FC<{}> = ({ children }) => {
  const [themeOptions, reduce] = useReducer<
    Reducer<InitialThemeOptionsProps, Action>
  >((state, action) => {
    switch (action.type) {
      case 'CHANGE':
        return {
          ...state,
          paletteType: normalizeThemeMode(action.payload.paletteType),
        }
      default:
        return state
    }
  }, InitialThemeOptions)

  const initialized = useRef(false)
  const dispatch = useCallback((action: Action) => {
    initialized.current = true
    const mode = normalizeThemeMode(action.payload.paletteType)
    try { localStorage.setItem(DEVICE_THEME_KEY, mode) } catch (_) { /* Keep the selection in memory when storage is unavailable. */ }
    reduce({ ...action, payload: { paletteType: mode } })
  }, [])
  useEffect(() => {
    try {
      const stored = localStorage.getItem(DEVICE_THEME_KEY)
      if (stored) dispatch({ type: 'CHANGE', payload: { paletteType: stored } })
    } catch (_) { /* Use the default until a mode is selected. */ }
  }, [dispatch])
  const initializeDeviceTheme = useCallback((legacy?: string) => {
    if (initialized.current) return
    // Seed existing devices once; later profile refreshes never overwrite local appearance.
    let mode = legacy
    try { mode = localStorage.getItem(DEVICE_THEME_KEY) || legacy } catch (_) {}
    dispatch({ type: 'CHANGE', payload: { paletteType: mode } })
  }, [dispatch])

  const selectedMode = themeOptions.paletteType
  const eInk = selectedMode === 'e-ink'
  const monochrome = selectedMode !== 'light'
  const paletteType = selectedMode === 'mono-dark' ? 'dark' : 'light'
  const dark = paletteType === 'dark'
  const mainText = eInk ? ink.primary : dark ? '#E6E6E6' : '#626262'
  const border = eInk ? ink.border : dark ? '#383838' : '#BCBCBC80'
  const selectedBorder = eInk ? ink.border : dark ? '#606060' : '#A5A5A5A6'
  const theme = useMemo(() => {
    return createTheme({
      monochrome,
      eInk,
      shape: { borderRadius: 16 },
      typography: {
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "PingFang SC", "Helvetica Neue", "Segoe UI", sans-serif',
        h6: { fontWeight: 500, fontSize: '1.125rem', letterSpacing: '-0.02em' },
        subtitle1: { fontWeight: 500, lineHeight: 1.55 },
        button: { fontWeight: 500, textTransform: 'none' },
        body2: { lineHeight: 1.65 },
      },
      palette: {
        mode: paletteType,
        primary: {
          main: monochrome ? mainText : '#376B9C',
        },
        secondary: {
          main: monochrome ? mainText : '#39777D',
        },
        ...(monochrome ? {
          error: { main: mainText }, warning: { main: mainText },
          info: { main: mainText }, success: { main: mainText },
          action: {
            active: mainText, selected: eInk ? ink.selected : dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.64)',
            hover: eInk ? ink.surface : dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.52)',
          },
        } : { error: { main: '#FA2A23', dark: '#A52A26', contrastText: '#181818' }, success: { main: '#5EAF50', dark: '#35752D', contrastText: '#183514' }, info: { main: '#5189C2', dark: '#376B9C', contrastText: '#102C48' }, warning: { main: '#E0AD53', dark: '#806020', contrastText: '#44300B' }, action: { active: '#376B9C', selected: 'rgba(112,152,191,.12)', hover: 'rgba(112,152,191,.08)' } }),
        divider: monochrome ? border : paletteType === 'light' ? 'rgba(80,80,80,0.12)' : 'rgba(255,255,255,0.14)',
        text: {
          primary: monochrome ? mainText : paletteType === 'light' ? '#454545' : '#f2f2f2',
          secondary: eInk ? ink.secondary : monochrome ? (dark ? '#B3B3B3' : '#737373') : paletteType === 'light' ? '#747474' : '#a0a0a0',
          ...(monochrome ? { disabled: eInk ? ink.secondary : dark ? '#929292' : '#808080' } : {}),
        },
        background: {
          default: eInk ? ink.page : paletteType === 'light' ? '#F3F3F3' : '#121212',
          paper: eInk ? ink.surface : monochrome ? (dark ? '#202020' : '#E7E7E7') : paletteType === 'light' ? '#f7f7f7' : '#202020',
        },
      },
      components: {
        ...(eInk ? {
          MuiFade: { defaultProps: { timeout: 0 } },
          MuiGrow: { defaultProps: { timeout: 0 } },
          MuiSlide: { defaultProps: { timeout: 0 } },
          MuiCollapse: { defaultProps: { timeout: 0 } },
          MuiDrawer: { defaultProps: { transitionDuration: 0 } },
          MuiPopover: { defaultProps: { transitionDuration: 0 } },
          MuiTooltip: { defaultProps: { TransitionProps: { timeout: 0 } } },
        } : {}),
        MuiButtonBase: {
          defaultProps: { disableRipple: true, disableTouchRipple: true, focusRipple: false },
        },
        MuiCssBaseline: {
          styleOverrides: {
            ...(monochrome ? {
              '*, *::before, *::after': { boxShadow: 'none !important', textShadow: 'none !important' },
              '.MuiSvgIcon-root': { color: 'inherit' },
              '.MuiInputBase-input::placeholder': { color: eInk ? ink.secondary : dark ? '#929292' : '#828282', opacity: 1 },
              '.Mui-selected, [aria-pressed="true"], [aria-current="true"]': {
                borderColor: selectedBorder,
                outline: "1px solid " + selectedBorder,
                outlineOffset: -1,
              },
              '[data-ui-tone="badge"]': {
                background: (eInk ? ink.selected : dark ? '#3A3A3A' : '#D8D8D8') + ' !important',
                color: mainText + ' !important',
              },
              'button[aria-pressed]': {
                border: '1px solid ' + border,
                color: eInk ? ink.secondary : dark ? '#929292' : '#A0A0A0',
                background: eInk ? ink.surface : dark ? 'rgba(255,255,255,.10)' : 'rgba(245,245,245,.42)',
              },
              'button[aria-pressed="true"], .MuiMenuItem-root.Mui-selected, .MuiButton-root.MuiButton-contained': {
                color: mainText + ' !important',
                background: (eInk ? ink.selected : dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.64)') + ' !important',
                borderColor: selectedBorder,
                outline: "1px solid " + selectedBorder,
                outlineOffset: -1,
              },
              '@media (prefers-reduced-transparency: reduce)': {
                'button[aria-pressed], .MuiMenuItem-root.Mui-selected, .MuiButton-root.MuiButton-contained': {
                  background: (eInk ? ink.selected : dark ? '#202020' : '#E7E7E7') + ' !important',
                },
              },
              '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': {
                'button[aria-pressed], .MuiMenuItem-root.Mui-selected, .MuiButton-root.MuiButton-contained': {
                  background: (eInk ? ink.selected : dark ? '#202020' : '#E7E7E7') + ' !important',
                },
              },
              '[data-ui-tone="rating"]': { color: mainText + ' !important' },
            } : { '.MuiAlert-standardError': { color: '#A52A26' }, '.MuiAlert-standardSuccess': { color: '#35752D' }, '.MuiAlert-standardWarning': { color: '#806020' }, '.MuiAlert-standardInfo': { color: '#376B9C' } }),
            ...(eInk ? {
              'html, body, *, *::before, *::after': {
                animation: 'none !important', transition: 'none !important',
                scrollBehavior: 'auto !important', backdropFilter: 'none !important',
                WebkitBackdropFilter: 'none !important', boxShadow: 'none !important',
                textShadow: 'none !important',
              },
              '.MuiPaper-root, .MuiDrawer-paper': { backgroundColor: ink.surface },
              '[data-ui-tone="badge"]': { background: ink.selected + ' !important', color: ink.primary + ' !important' },
            } : {}),
            html: { WebkitTextSizeAdjust: '100%', scrollPaddingTop: 88 },
            body: {
              '--ui-cover-surface': eInk ? ink.surface : dark ? '#202020' : '#E7E7E7',
              '--ui-loading-color': eInk ? ink.primary : monochrome ? (dark ? '#EEEEEE' : '#848484') : '#376B9C',
              ...(monochrome ? {
                '--ui-rating-color': mainText,
                '--ui-selected-surface': eInk ? ink.selected : dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.64)',
              } : {}),
              WebkitFontSmoothing: 'antialiased',
              fontOpticalSizing: 'auto',
              overflowWrap: 'break-word',
            },
            'a, button, input, [role="button"]': { WebkitTapHighlightColor: 'transparent' },
            // Also suppress ripple on controls that explicitly override MUI defaults.
            '.MuiTouchRipple-root': { display: 'none !important' },
            // Immediate press feedback changes foreground only: glass and selected
            // surfaces retain their material, geometry and persistent state.
            'button:not(:disabled):not([aria-disabled="true"]):active, .MuiButtonBase-root:not(.Mui-disabled):not([aria-disabled="true"]):active, .MuiChip-clickable:not(.Mui-disabled):active, [role="button"]:not([aria-disabled="true"]):not(.Mui-disabled):active': {
              color: (dark ? '#929292' : '#404040') + ' !important',
              '& .MuiSvgIcon-root, & .MuiTypography-root, & .MuiChip-label': {
                color: (dark ? '#929292' : '#404040') + ' !important',
              },
            },
            '.MuiButtonBase-root.Mui-focusVisible': {
              outline: '2px solid ' + (monochrome ? mainText : '#376B9C'),
              outlineOffset: -3,
            },
            ':focus-visible': {
              outline: monochrome ? '2px solid ' + mainText : '2px solid #376B9C',
              outlineOffset: -3,
            },
            '@media (prefers-reduced-motion: reduce)': {
              '*, *::before, *::after': {
                animation: 'none !important',
                transitionDuration: eInk ? '0ms !important' : '100ms !important',
              },
            },
          },
        },
        MuiCard: {
          styleOverrides: {
            root: ({ theme }) => ({
              ...glassSurface(theme, 'panel'),
              boxShadow: 'none',
              borderRadius: BUBBLE_RADIUS,
            }),
          },
        },
        MuiInputBase: {
          styleOverrides: { input: { fontSize: 16 } },
        },
        MuiOutlinedInput: {
          styleOverrides: {
            root: {
              borderRadius: 16,
              '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 1 },
            },
          },
        },
        MuiIconButton: {
          styleOverrides: { root: { minWidth: 44, minHeight: 44 } },
        },
        MuiBottomNavigationAction: {
          styleOverrides: {
            root: {
              minWidth: 0,
              maxWidth: 128,
              minHeight: 64,
              padding: '6px 4px',
              '& .MuiBottomNavigationAction-label': {
                fontSize: 11,
                fontWeight: 500,
                marginTop: 2,
              },
              '& .MuiSvgIcon-root': {
                width: 44,
                height: 30,
                padding: '3px 10px',
                borderRadius: 12,
              },
              '&.Mui-selected .MuiSvgIcon-root': {
                backgroundColor:
                  eInk ? ink.selected : paletteType === 'light' ? (monochrome ? '#efecfc' : '#E1E9F1') : '#34304d',
              },
              '&.Mui-selected .MuiBottomNavigationAction-label': {
                fontSize: 11,
              },
            },
          },
        },
        MuiDialog: {
          defaultProps: { BackdropProps: { invisible: true } },
          styleOverrides: {
            paper: ({ theme }) => ({
              ...glassSurface(theme, 'panel'),
              borderRadius: BUBBLE_RADIUS,
            }),
            paperFullScreen: ({ theme }) => ({
              borderRadius: 0,
              backgroundColor: theme.palette.background.paper,
              backgroundImage: 'none',
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none',
            }),
          },
        },
        MuiListItem: {
          styleOverrides: { button: { minHeight: 52, borderRadius: 10 } },
        },
        MuiChip: {
          styleOverrides: {
            root: { borderRadius: 16, fontWeight: 500, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', verticalAlign: 'middle' },
            label: { display: 'block', textAlign: 'center', minWidth: 0, lineHeight: 1.4 },
          },
        },
        MuiAppBar: {
          styleOverrides: {
            colorPrimary: ({ theme }) => ({
              color: theme.palette.text.primary,
              backgroundColor: theme.palette.background.paper,
              borderBottom: `1px solid ${theme.palette.divider}`,
              boxShadow: 'none',
            }),
          },
        },
        MuiButton: {
          defaultProps: { disableElevation: true },
          styleOverrides: {
            root: { minHeight: 44, borderRadius: 16, padding: '10px 18px' },
          },
        },
      },
    })
  }, [paletteType, monochrome, eInk])

  const matches = useMediaQuery(theme.breakpoints.down('sm'), {
    defaultMatches: true,
  })
  useEffect(() => {
    document.querySelector('meta[name=theme-color]')?.setAttribute(
      'content', eInk ? ink.page : paletteType === 'dark' ? '#000000' : '#F3F3F3'
    )
  }, [paletteType, eInk])

  return (
    <StyledEngineProvider injectFirst>
      <MuiThemeProvider theme={theme}>
        <DispatchContext.Provider value={dispatch}>
          <ModeContext.Provider value={selectedMode}>
            <InitializeThemeContext.Provider value={initializeDeviceTheme}>
              <IsMobile.Provider value={matches}>{children}</IsMobile.Provider>
            </InitializeThemeContext.Provider>
          </ModeContext.Provider>
        </DispatchContext.Provider>
      </MuiThemeProvider>
    </StyledEngineProvider>
  )
}

export default ThemeProvider

export function useThemeState() {
  const dispatch = useContext(DispatchContext)
  return dispatch
}
export function useIsmobile() {
  const matches = useContext(IsMobile)
  return matches
}
