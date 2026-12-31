import { useEffect, useState } from 'react'
import {
  ApiError,
  apiServerInfo,
  apiUnlock,
  clearServerKey,
  isAccountDisabled,
  isNativeApp,
  loadServerKey,
  loadServerUrl,
  saveServerKey,
  saveServerUrl,
  validateServerUrl,
  withScheme,
} from '@/lib/api'
import { useI18n } from '@/lib/i18n'

/**
 * Sign-in flow shared by both interfaces: 1. server address -> 2. server key -> 3. account.
 * Each step is checked by the server before moving on. The key is stored per server.
 */
export type AuthStep = 'server' | 'key' | 'account'

interface Options {
  open: boolean
  login: (username: string, password: string) => Promise<void>
  register: (username: string, password: string) => Promise<void>
  onDone: () => void
}

function initialStep(native: boolean): AuthStep {
  // On the web, the default server is the one serving the page: no address to type.
  if (native && !loadServerUrl()) return 'server'
  if (!loadServerKey()) return 'key'
  return 'account'
}

export function useServerAuthFlow({ open, login, register, onDone }: Options) {
  const { t } = useI18n()
  const native = isNativeApp()
  const [step, setStep] = useState<AuthStep>(() => initialStep(native))
  const [serverInput, setServerInput] = useState(() => loadServerUrl() ?? '')
  const [keyInput, setKeyInput] = useState('')
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setStep(initialStep(native))
    setServerInput(loadServerUrl() ?? '')
    setKeyInput('')
    setPassword('')
    setConfirmPassword('')
    setError(null)
  }, [open, native])

  const savedServer = loadServerUrl()
  const serverLabel = savedServer ?? t('ce serveur', 'this server')

  // --- Step 1: server address ---
  const serverCandidate = withScheme(serverInput)
  const serverValidation = serverCandidate ? validateServerUrl(serverCandidate) : null
  const serverInvalid =
    serverValidation && !serverValidation.ok
      ? serverValidation.reason === 'https-required'
        ? t(
            'Utilise https:// (http:// seulement pour une adresse du réseau local)',
            'Use https:// (http:// only for a local network address)',
          )
        : t('Adresse invalide (ex. 192.168.1.50:8088)', 'Invalid address (e.g. 192.168.1.50:8088)')
      : null
  const canSubmitServer =
    !busy && (serverValidation ? serverValidation.ok : !native)

  // --- Step 2 / 3 ---
  const canSubmitKey = !busy && keyInput.trim().length > 0
  const isRegister = tab === 'register'
  // Registration asks for the password twice to avoid typos.
  const passwordMismatch = isRegister && confirmPassword.length > 0 && confirmPassword !== password
  const canSubmitAccount =
    !busy &&
    username.trim().length >= 3 &&
    password.length >= (isRegister ? 8 : 1) &&
    (!isRegister || confirmPassword === password)

  const networkError = () =>
    t(
      'Serveur injoignable. Vérifie l’adresse et que tu es sur le bon réseau.',
      'Server unreachable. Check the address and your network.',
    )

  const tooMany = (err: ApiError) =>
    err.status === 429
      ? t('Trop d’essais. Réessaie dans une minute.', 'Too many attempts. Try again in a minute.')
      : null

  const run = async (fn: () => Promise<void>, describe: (err: unknown) => string) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(describe(err))
    } finally {
      setBusy(false)
    }
  }

  const submitServer = () =>
    run(
      async () => {
        const url = serverValidation?.ok ? serverValidation.url : ''
        await apiServerInfo(url)
        const previous = loadServerUrl() ?? ''
        saveServerUrl(url)
        setServerInput(url)
        if (url !== previous) clearServerKey()
        setKeyInput('')
        setStep(loadServerKey() ? 'account' : 'key')
      },
      (err) => {
        if (err instanceof ApiError && err.message === 'not-motion')
          return t(
            'Cette adresse répond, mais ce n’est pas un serveur Motion.',
            'This address answers, but it is not a Motion server.',
          )
        if (err instanceof ApiError && err.status === 404)
          return t(
            'Pas de serveur Motion à cette adresse (vérifie le port).',
            'No Motion server at this address (check the port).',
          )
        if (err instanceof ApiError)
          return t(`Erreur du serveur (${err.status})`, `Server error (${err.status})`)
        return networkError()
      },
    )

  const submitKey = () =>
    run(
      async () => {
        await apiUnlock(keyInput)
        saveServerKey(keyInput)
        setKeyInput('')
        setStep('account')
      },
      (err) => {
        if (err instanceof ApiError && err.status === 403)
          return t('Clé incorrecte.', 'Wrong key.')
        if (err instanceof ApiError)
          return tooMany(err) ?? t(`Erreur du serveur (${err.status})`, `Server error (${err.status})`)
        return networkError()
      },
    )

  const submitAccount = () =>
    run(
      async () => {
        if (isRegister) await register(username, password)
        else await login(username, password)
        setPassword('')
        setConfirmPassword('')
        onDone()
      },
      (err) => {
        if (isAccountDisabled(err))
          return t(
            'Ce compte est suspendu. Contacte l’administrateur du serveur.',
            'This account is suspended. Contact the server admin.',
          )
        if (err instanceof ApiError) {
          if (err.status === 403) {
            // The key changed on the server since it was entered.
            clearServerKey()
            setStep('key')
            return t(
              'La clé du serveur a changé : saisis la nouvelle.',
              'The server key changed: enter the new one.',
            )
          }
          if (err.status === 401) return t('Identifiants incorrects.', 'Wrong username or password.')
          if (err.status === 409)
            return t('Ce nom d’utilisateur est déjà pris.', 'Username already taken.')
          if (err.status === 422)
            return t(
              'Nom : 3 à 32 caractères (lettres, chiffres, _ . -). Mot de passe : 8 caractères min.',
              'Username: 3-32 chars (letters, digits, _ . -). Password: 8 chars min.',
            )
          return tooMany(err) ?? t(`Erreur du serveur (${err.status})`, `Server error (${err.status})`)
        }
        return networkError()
      },
    )

  const goTo = (next: AuthStep) => {
    setError(null)
    setStep(next)
  }

  return {
    native,
    step,
    goTo,
    busy,
    error,
    clearError: () => setError(null),
    serverLabel,
    server: {
      value: serverInput,
      set: (v: string) => {
        setServerInput(v)
        setError(null)
      },
      invalid: serverInvalid,
      canSubmit: canSubmitServer,
      submit: submitServer,
    },
    key: {
      value: keyInput,
      set: (v: string) => {
        setKeyInput(v)
        setError(null)
      },
      canSubmit: canSubmitKey,
      submit: submitKey,
    },
    account: {
      tab,
      setTab: (v: 'login' | 'register') => {
        setTab(v)
        setError(null)
      },
      isRegister,
      username,
      setUsername,
      password,
      setPassword,
      confirmPassword,
      setConfirmPassword,
      passwordMismatch,
      canSubmit: canSubmitAccount,
      submit: submitAccount,
    },
  }
}
