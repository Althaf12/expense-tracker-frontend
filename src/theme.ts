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
      primary: { main: '#6a4ce2', light: '#8a72ec', dark: '#5236c4' },
      secondary: { main: '#12865c' },
      error: { main: '#d6365a' },
      success: { main: '#12865c' },
      background: { default: '#f6f5fb', paper: '#ffffff' },
      text: { primary: '#1c1638', secondary: '#524b6e' },
      divider: 'rgba(28,22,56,0.09)',
    }
  }

  return {
    mode,
    primary: { main: '#a08bff', light: '#c4b5ff', dark: '#8670f0' },
    secondary: { main: '#45d39b' },
    error: { main: '#ff6b8a' },
    success: { main: '#45d39b' },
    background: { default: '#121022', paper: '#1a172e' },
    text: { primary: '#eeecfa', secondary: '#b0abc9' },
    divider: 'rgba(236,233,250,0.08)',
  }
}

const baseTypography = {
  fontFamily: '"Sora Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
  h1: { fontWeight: 600, fontSize: '2.4615rem', lineHeight: 1.15 },
  h2: { fontWeight: 600, fontSize: '1.8462rem', lineHeight: 1.25 },
  h3: { fontWeight: 600, fontSize: '1.5385rem', lineHeight: 1.3 },
  h4: { fontWeight: 500, fontSize: '1.2308rem', lineHeight: 1.3 },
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
      MuiTypography: { defaultProps: { color: 'inherit' } },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 999 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiLink: { defaultProps: { underline: 'hover' } },
    },
  })

export const createAppTheme = (mode: PaletteMode) => buildTheme(mode)

export default createAppTheme
