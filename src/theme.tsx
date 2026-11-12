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
} from 'react'
declare module '@mui/styles/defaultTheme' {
  interface DefaultTheme extends Theme {}
}

declare module '@mui/material/styles' {
  interface Theme { monochrome?: boolean }
  interface ThemeOptions { monochrome?: boolean }
}
export type ThemeMode = 'light' | 'mono-light' | 'mono-dark'
export const normalizeThemeMode = (value?: string): ThemeMode =>
  value === 'dark' || value === 'mono-dark' ? 'mono-dark' : value === 'light' ? 'light' : 'mono-light'
export const DispatchContext = createContext<React.Dispatch<Action>>(() => {})
export const IsMobile = createContext<boolean | null>(null)
export type Action = { type: 'CHANGE'; payload: any }
export interface InitialThemeOptionsProps {
  paletteType: ThemeMode
}
const InitialThemeOptions: InitialThemeOptionsProps = {
  paletteType: 'mono-light',
}

const ThemeProvider: FC<{}> = ({ children }) => {
  const [themeOptions, dispatch] = useReducer<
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

  const selectedMode = themeOptions.paletteType
  const monochrome = selectedMode !== 'light'
  const paletteType = selectedMode === 'mono-dark' ? 'dark' : 'light'
  const dark = paletteType === 'dark'
  const mainText = dark ? '#D6D6D6' : '#626262'
  const border = dark ? '#FFFFFF30' : '#BCBCBC80'
  const selectedBorder = dark ? '#FFFFFF59' : '#A5A5A5A6'
  const theme = useMemo(() => {
    return createTheme({
      monochrome,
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
          main: monochrome ? mainText : '#77728F',
        },
        secondary: {
          main: monochrome ? mainText : '#967E85',
        },
        ...(monochrome ? {
          error: { main: mainText }, warning: { main: mainText },
          info: { main: mainText }, success: { main: mainText },
          action: {
            active: mainText, selected: dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.64)',
            hover: dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.52)',
          },
        } : { error: { main: '#A06E73' }, success: { main: '#69816F' }, info: { main: '#718A9E' }, warning: { main: '#AC916D' } }),
        divider: monochrome ? border : paletteType === 'light' ? 'rgba(80,80,80,0.12)' : 'rgba(255,255,255,0.14)',
        text: {
          primary: monochrome ? mainText : paletteType === 'light' ? '#454545' : '#f2f2f2',
          secondary: monochrome ? (dark ? '#C4C4C4' : '#737373') : paletteType === 'light' ? '#747474' : '#a0a0a0',
          ...(monochrome ? { disabled: dark ? '#AAAAAA' : '#808080' } : {}),
        },
        background: {
          default: paletteType === 'light' ? '#F3F3F3' : '#000000',
          paper: monochrome ? (dark ? '#202020' : '#E7E7E7') : paletteType === 'light' ? '#f7f7f7' : '#202020',
        },
      },
      components: {
        MuiButtonBase: {
          defaultProps: { disableRipple: true, disableTouchRipple: true, focusRipple: false },
        },
        MuiCssBaseline: {
          styleOverrides: {
            ...(monochrome ? {
              '*, *::before, *::after': { boxShadow: 'none !important', textShadow: 'none !important' },
              '.MuiSvgIcon-root': { color: 'inherit' },
              '.MuiInputBase-input::placeholder': { color: dark ? '#AAAAAA' : '#828282', opacity: 1 },
              '.Mui-selected, [aria-pressed="true"], [aria-current="true"]': {
                borderColor: selectedBorder,
                outline: "1px solid " + selectedBorder,
                outlineOffset: -1,
              },
              '[data-ui-tone="badge"]': {
                background: (dark ? '#3A3A3A' : '#D8D8D8') + ' !important',
                color: mainText + ' !important',
              },
              'button[aria-pressed]': {
                border: '1px solid ' + border,
                color: dark ? '#929292' : '#A0A0A0',
                background: dark ? 'rgba(255,255,255,.10)' : 'rgba(245,245,245,.42)',
              },
              'button[aria-pressed="true"], .MuiMenuItem-root.Mui-selected, .MuiButton-root.MuiButton-contained': {
                color: mainText + ' !important',
                background: (dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.64)') + ' !important',
                borderColor: selectedBorder,
                outline: "1px solid " + selectedBorder,
                outlineOffset: -1,
              },
              '@media (prefers-reduced-transparency: reduce)': {
                'button[aria-pressed], .MuiMenuItem-root.Mui-selected, .MuiButton-root.MuiButton-contained': {
                  background: (dark ? '#202020' : '#E7E7E7') + ' !important',
                },
              },
              '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))': {
                'button[aria-pressed], .MuiMenuItem-root.Mui-selected, .MuiButton-root.MuiButton-contained': {
                  background: (dark ? '#202020' : '#E7E7E7') + ' !important',
                },
              },
              '[data-ui-tone="rating"]': { color: mainText + ' !important' },
              '#nprogress .bar': { background: mainText + ' !important' },
              '#nprogress .peg': { boxShadow: 'none !important' },
            } : { '[data-ui-tone="badge"]': { filter: 'saturate(.4)' } }),
            html: { WebkitTextSizeAdjust: '100%', scrollPaddingTop: 88 },
            body: {
              '--ui-loading-color': monochrome ? (dark ? '#EEEEEE' : '#848484') : '#77728F',
              ...(monochrome ? {
                '--ui-rating-color': mainText,
                '--ui-selected-surface': dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.64)',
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
              color: (dark ? '#AAAAAA' : '#404040') + ' !important',
              '& .MuiSvgIcon-root, & .MuiTypography-root, & .MuiChip-label': {
                color: (dark ? '#AAAAAA' : '#404040') + ' !important',
              },
            },
            '.MuiButtonBase-root.Mui-focusVisible': {
              outline: '2px solid ' + (monochrome ? mainText : '#77728F'),
              outlineOffset: -3,
            },
            ':focus-visible': {
              outline: monochrome ? '2px solid ' + mainText : '2px solid #8f80ee',
              outlineOffset: -3,
            },
            '@media (prefers-reduced-motion: reduce)': {
              '*, *::before, *::after': {
                animation: 'none !important',
                transitionDuration: '100ms !important',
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
                  paletteType === 'light' ? '#efecfc' : '#34304d',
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
  }, [paletteType, monochrome])

  const matches = useMediaQuery(theme.breakpoints.down('sm'), {
    defaultMatches: true,
  })
  useEffect(() => {
    document.querySelector('meta[name=theme-color]')?.setAttribute(
      'content', paletteType === 'dark' ? '#000000' : '#F3F3F3'
    )
  }, [paletteType])

  return (
    <StyledEngineProvider injectFirst>
      <MuiThemeProvider theme={theme}>
        <DispatchContext.Provider value={dispatch}>
          <IsMobile.Provider value={matches}>{children}</IsMobile.Provider>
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
