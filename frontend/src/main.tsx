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

if (!Capacitor.isNativePlatform()) {
  registerSW({ immediate: true })
}

// The user picked the classic interface: open it instead of rendering this one.
if (!redirectToChosenUi('material')) {
  // Before the first render, so the app never paints with the wrong palette.
  applyStoredTheme()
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
