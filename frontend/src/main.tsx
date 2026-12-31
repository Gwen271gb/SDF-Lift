import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { registerSW } from 'virtual:pwa-register'
import App from '@/App'
import { AppErrorBoundary } from '@/components/AppErrorBoundary'
import '@/index.css'
import { applyStoredTheme } from '@/theme'
import { applyStoredAppIcon } from '@/lib/appIcon'
import { redirectToChosenUi } from '@/lib/uiVariant'
import { installNativeBackButton } from '@/lib/backStack'
import { installGlobalHaptics } from '@/lib/haptics'
import { loadSecrets, usesNativeSecrets } from '@/lib/secretStore'

if (!Capacitor.isNativePlatform()) {
  registerSW({ immediate: true })
}

// The user picked the classic interface: open it instead of rendering this one.
if (!redirectToChosenUi('material')) {
  // Before the first render, so the app never paints with the wrong palette.
  const themeReady = applyStoredTheme()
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
  const secretsReady = usesNativeSecrets() ? loadSecrets() : undefined
  // Even if the palette could not be loaded: the app must open.
  void Promise.allSettled([themeReady, secretsReady]).then(render)
}
