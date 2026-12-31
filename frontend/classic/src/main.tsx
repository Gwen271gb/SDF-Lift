import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import { AppErrorBoundary } from '../../src/components/AppErrorBoundary'
import '@/index.css'
import { redirectToChosenUi } from '@/lib/uiVariant'
import { installNativeBackButton } from '@/lib/backStack'
import { installGlobalHaptics } from '../../src/lib/haptics'
import { applyStoredAppIcon } from '../../src/lib/appIcon'
import { loadSecrets, usesNativeSecrets } from '../../src/lib/secretStore'

// Classic interface (original design). The service worker is registered by
// the Material app at the site root and also covers /classic/.
if (!redirectToChosenUi('classic')) {
  applyStoredAppIcon()
  installNativeBackButton()
  installGlobalHaptics()

  const render = () =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <AppErrorBoundary>
          <App />
        </AppErrorBoundary>
      </StrictMode>,
    )
  // Android: the session is read from a native file (loadSecrets never rejects).
  if (usesNativeSecrets()) void loadSecrets().then(render)
  else render()
}
