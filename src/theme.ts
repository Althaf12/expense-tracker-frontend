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
      primary: { main: '#2747c9', light: '#4f6bdc', dark: '#1c3599' },
      secondary: { main: '#16a34a' },
      error: { main: '#dc2626' },
      success: { main: '#16a34a' },
      background: { default: '#fafafa', paper: '#ffffff' },
      text: { primary: '#171717', secondary: '#525252' },
      divider: 'rgba(23,23,23,0.08)',
    }
  }

  return {
    mode,
    primary: { main: '#8ea6ff', light: '#b4c3ff', dark: '#6d86e8' },
    secondary: { main: '#4cc38a' },
    error: { main: '#e5484d' },
    success: { main: '#4cc38a' },
    background: { default: '#0f0f11', paper: '#17171a' },
    text: { primary: '#ededf0', secondary: '#a5a5ad' },
    divider: 'rgba(237,237,240,0.08)',
  }
}

const baseTypography = {
  fontFamily: '"Instrument Sans Variable", system-ui, -apple-system, "Segoe UI", sans-serif',
  h1: { fontWeight: 500, fontSize: '2.4615rem', lineHeight: 1.15 },
  h2: { fontWeight: 500, fontSize: '1.8462rem', lineHeight: 1.25 },
  h3: { fontWeight: 500, fontSize: '1.5385rem', lineHeight: 1.3 },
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
