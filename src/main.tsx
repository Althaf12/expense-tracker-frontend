import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/red-hat-display'
import './styles.css'

const rootElement = document.getElementById('root') as HTMLElement | null

if (!rootElement) {
  throw new Error('Root element with id "root" was not found in the document.')
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
