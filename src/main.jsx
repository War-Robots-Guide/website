import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import { getLegacyHashPath } from './config/routes'

const legacyPath = getLegacyHashPath(window.location.pathname, window.location.hash)

if (legacyPath) {
  window.location.replace(legacyPath)
} else {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (!registration) return

      function checkForUpdate() {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          // A transient network failure can be retried on the next check.
          registration.update().catch(() => {})
        }
      }

      document.addEventListener('visibilitychange', checkForUpdate)
      window.setInterval(checkForUpdate, 60 * 60 * 1000)
    },
  })

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
