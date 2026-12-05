import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import '@/index.css'
import { redirectToChosenUi } from '@/lib/uiVariant'

// Classic interface (original design). The service worker is registered by
// the Material app at the site root and also covers /classic/.
if (!redirectToChosenUi('classic')) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
