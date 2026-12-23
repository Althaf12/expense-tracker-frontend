import { createTheme } from '@mui/material/styles'
import type { PaletteMode } from '@mui/material'

const breakpointValues = {
  xs: 0,
  sm: 640,
  md: 960,
  lg: 1280,
  xl: 1600,
}

const buildPalette = (mode: PaletteMode) => {
  if (mode === 'light') {
    return {
      mode,
      primary: { main: '#47750b', light: '#6a9c27', dark: '#365b06' },
      secondary: { main: '#12865c' },
      error: { main: '#d6365a' },
      success: { main: '#12865c' },
      background: { default: '#f3f6ee', paper: '#ffffff' },
      text: { primary: '#141d16', secondary: '#46514a' },
      divider: 'rgba(18,28,20,0.09)',
    }
  }

  return {
    mode,
    primary: { main: '#b2e84a', light: '#c9f279', dark: '#94c936' },
    secondary: { main: '#45d39b' },
    error: { main: '#ff6b8a' },
    success: { main: '#45d39b' },
    background: { default: '#080c1a', paper: '#111a2c' },
    text: { primary: '#eef1fa', secondary: '#bcc4d9' },
    divider: 'rgba(226,232,255,0.1)',
  }
}

const displayFont = '"Red Hat Display Variable", "Instrument Sans Variable", system-ui, sans-serif'

const baseTypography = {
  fontFamily: '"Instrument Sans Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
  h1: { fontFamily: displayFont, fontWeight: 700, fontSize: '2.4615rem', lineHeight: 1.15 },
  h2: { fontFamily: displayFont, fontWeight: 700, fontSize: '1.8462rem', lineHeight: 1.25 },
  h3: { fontFamily: displayFont, fontWeight: 700, fontSize: '1.5385rem', lineHeight: 1.3 },
  h4: { fontFamily: displayFont, fontWeight: 700, fontSize: '1.2308rem', lineHeight: 1.3 },
  h5: { fontFamily: displayFont, fontWeight: 700 },
  h6: { fontFamily: displayFont, fontWeight: 700 },
  body1: { fontSize: '1.0769rem', lineHeight: 1.65 },
  body2: { fontSize: '1rem', lineHeight: 1.6 },
  subtitle1: { fontSize: '1.0769rem', fontWeight: 500 },
  subtitle2: { fontSize: '1rem', fontWeight: 500 },
  button: { fontWeight: 500, textTransform: 'none' as const },
}

const buildTheme = (mode: PaletteMode) =>
  createTheme({
    palette: buildPalette(mode),
    breakpoints: { values: breakpointValues },
    spacing: 4,
    typography: baseTypography,
    shape: { borderRadius: 12 },
    components: {
      // The page itself is clear: the colour wash sits behind it, over the colour on <html>
      MuiCssBaseline: { styleOverrides: { body: { backgroundColor: 'transparent' } } },
      MuiTypography: { defaultProps: { color: 'inherit' } },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 999 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiLink: { defaultProps: { underline: 'hover' } },
    },
  })

export const createAppTheme = (mode: PaletteMode) => buildTheme(mode)

export default createAppTheme
