import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import { AppErrorBoundary } from '../../src/components/AppErrorBoundary'
import '@/index.css'
import { redirectToChosenUi } from '@/lib/uiVariant'
import { installNativeBackButton } from '@/lib/backStack'
import { installGlobalHaptics } from '../../src/lib/haptics'
import { applyStoredAppIcon } from '../../src/lib/appIcon'

// Classic interface (original design). The service worker is registered by
// the Material app at the site root and also covers /classic/.
if (!redirectToChosenUi('classic')) {
  applyStoredAppIcon()
  installNativeBackButton()
  installGlobalHaptics()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>,
  )
}
