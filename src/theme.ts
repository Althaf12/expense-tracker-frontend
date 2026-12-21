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
      primary: { main: '#13795b', light: '#2f9474', dark: '#0d5c45' },
      secondary: { main: '#c4402c' },
      error: { main: '#c4402c' },
      success: { main: '#13795b' },
      background: { default: '#f2f6f3', paper: '#ffffff' },
      text: { primary: '#10211b', secondary: '#45574f' },
      divider: 'rgba(16,33,27,0.09)',
    }
  }

  return {
    mode,
    primary: { main: '#4fd1a0', light: '#86e3bf', dark: '#2fae80' },
    secondary: { main: '#ff7a66' },
    error: { main: '#ff7a66' },
    success: { main: '#4fd1a0' },
    background: { default: '#0b1512', paper: '#12201b' },
    text: { primary: '#e8f1ec', secondary: '#a6b8af' },
    divider: 'rgba(232,241,236,0.08)',
  }
}

const baseTypography = {
  fontFamily: '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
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
    shape: { borderRadius: 8 },
    components: {
      MuiTypography: { defaultProps: { color: 'inherit' } },
      MuiButton: { defaultProps: { disableElevation: true } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiLink: { defaultProps: { underline: 'hover' } },
    },
  })

export const createAppTheme = (mode: PaletteMode) => buildTheme(mode)

export default createAppTheme
