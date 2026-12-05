import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import '@/index.css'
import { redirectToChosenUi } from '@/lib/uiVariant'
import { installNativeBackButton } from '@/lib/backStack'

// Classic interface (original design). The service worker is registered by
// the Material app at the site root and also covers /classic/.
if (!redirectToChosenUi('classic')) {
  installNativeBackButton()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
