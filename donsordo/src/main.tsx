import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppRoot } from './app/AppRoot'
import { GlobalLoadingOverlay } from './app/global-loading'
import './styles/tokens.css'
import './styles/global.css'
import './styles/screens.css'
import './app/app.css'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* sin conexión offline */
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <>
      <AppRoot />
      <GlobalLoadingOverlay />
    </>
  </StrictMode>,
)
