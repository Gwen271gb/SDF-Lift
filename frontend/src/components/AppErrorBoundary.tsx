/**
 * Last-resort screen when rendering crashes, instead of a blank page that comes back at
 * every start (bad data is persisted). Offers to reload, to copy the local data, or to
 * reset this device (synced data comes back after signing in again).
 *
 * Shared by both interfaces (classic/src imports this file directly): no `@/` imports,
 * no theme classes (inline styles work in both).
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { clearAuth } from '../lib/api'

const APP_STATE_KEYS = ['sdf_lift_app_state_v2', 'sdf_lift_app_state_v1']
/** Cleared by a reset, with the session: data and sync state (server address and key are kept). */
const RESET_KEYS = [...APP_STATE_KEYS, 'sdf_lift_rescue_v1', 'sdf_lift_sync_v1']

function isEnglish(): boolean {
  try {
    const raw = localStorage.getItem(APP_STATE_KEYS[0])
    const lang = raw ? JSON.parse(raw)?.settings?.language : undefined
    if (lang === 'en' || lang === 'fr') return lang === 'en'
  } catch {
    // unreadable state: fall back to the browser language
  }
  return typeof navigator !== 'undefined' && navigator.language?.startsWith('en')
}

interface State {
  error: Error | null
  copied: boolean | null
}

const button = {
  display: 'block',
  width: '100%',
  padding: '14px 16px',
  marginTop: 12,
  borderRadius: 999,
  border: '1px solid rgba(255,255,255,0.18)',
  background: 'rgba(255,255,255,0.08)',
  color: '#fff',
  font: 'inherit',
  fontWeight: 600,
  cursor: 'pointer',
} as const

export class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, copied: null }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Motion crashed', error, info.componentStack)
  }

  private copyData = async () => {
    // App data only: never the session token or the server key.
    const dump: Record<string, unknown> = {}
    for (const key of APP_STATE_KEYS) dump[key] = localStorage.getItem(key)
    try {
      await navigator.clipboard.writeText(JSON.stringify(dump))
      this.setState({ copied: true })
    } catch {
      this.setState({ copied: false })
    }
  }

  private reset = () => {
    const en = isEnglish()
    const ok = window.confirm(
      en
        ? 'Erase the data stored on this device? Data synced with your server comes back when you sign in again.'
        : 'Effacer les données de ce téléphone ? Celles synchronisées avec ton serveur reviendront quand tu te reconnecteras.',
    )
    if (!ok) return
    for (const key of RESET_KEYS) localStorage.removeItem(key)
    clearAuth()
    window.location.reload()
  }

  render() {
    const { error, copied } = this.state
    if (!error) return this.props.children
    const en = isEnglish()
    return (
      <div
        role="alert"
        style={{
          minHeight: '100dvh',
          boxSizing: 'border-box',
          padding: '64px 24px 32px',
          background: '#000',
          color: '#eee',
          fontFamily: 'system-ui, sans-serif',
          maxWidth: 480,
          margin: '0 auto',
        }}
      >
        <h1 style={{ fontSize: 26, margin: '0 0 12px', color: '#fff' }}>
          {en ? 'Something went wrong' : 'Oups, un problème est survenu'}
        </h1>
        <p style={{ margin: 0, lineHeight: 1.5, color: '#bbb' }}>
          {en
            ? 'Motion could not display this screen. Your data is still on this device: try reloading first.'
            : "Motion n'a pas pu afficher cet écran. Tes données sont toujours sur ce téléphone : essaie d'abord de recharger."}
        </p>
        <button type="button" style={{ ...button, background: '#fff', color: '#000' }} onClick={() => window.location.reload()}>
          {en ? 'Reload' : 'Recharger'}
        </button>
        <button type="button" style={button} onClick={() => void this.copyData()}>
          {copied === true
            ? en
              ? 'Data copied'
              : 'Données copiées'
            : copied === false
              ? en
                ? 'Copy failed'
                : 'Copie impossible'
              : en
                ? 'Copy my data (backup)'
                : 'Copier mes données (sauvegarde)'}
        </button>
        <button type="button" style={{ ...button, color: '#ff8a80' }} onClick={this.reset}>
          {en ? 'Reset this device' : 'Réinitialiser ce téléphone'}
        </button>
        <p style={{ marginTop: 24, fontSize: 12, color: '#777', wordBreak: 'break-word' }}>{error.message}</p>
      </div>
    )
  }
}
