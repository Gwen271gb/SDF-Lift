import { useState } from 'react'
import { Loader2, UserRound, X } from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { ApiError } from '@/lib/api'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

interface AuthDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Warn that the current demo data will be replaced by the account data. */
  replacesDemo?: boolean
  onSuccess?: () => void
}

const inputClass =
  'h-14 w-full rounded-2xl border border-white/[0.08] bg-black/40 px-4 text-[16px] text-white outline-none placeholder:text-zinc-600 focus:border-white/30'

export function AuthDrawer({ open, onOpenChange, replacesDemo, onSuccess }: AuthDrawerProps) {
  const { login, register } = useAppData()
  const { t } = useI18n()
  const [tab, setTab] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isRegister = tab === 'register'
  const canSubmit =
    username.trim().length >= 3 &&
    password.length >= (isRegister ? 8 : 1) &&
    (!isRegister || inviteCode.trim().length > 0) &&
    !busy

  const describeError = (err: unknown): string => {
    if (err instanceof ApiError) {
      if (err.status === 401) return t('Identifiants incorrects', 'Wrong username or password')
      if (err.status === 403) return t("Code d'invitation invalide", 'Invalid invite code')
      if (err.status === 409) return t("Ce nom d'utilisateur est déjà pris", 'Username already taken')
      if (err.status === 422)
        return t(
          "Nom : 3-32 caractères (lettres, chiffres, _ . -). Mot de passe : 8 caractères min.",
          'Username: 3-32 chars (letters, digits, _ . -). Password: 8 chars min.',
        )
      return t(`Erreur serveur (${err.status})`, `Server error (${err.status})`)
    }
    return t(
      'Serveur injoignable. Vérifie ta connexion.',
      'Server unreachable. Check your connection.',
    )
  }

  const submit = async () => {
    if (!canSubmit) return
    setBusy(true)
    setError(null)
    try {
      if (isRegister) await register(username, password, inviteCode)
      else await login(username, password)
      setPassword('')
      setInviteCode('')
      toast.success(t('Connecté, synchronisation…', 'Signed in, syncing…'))
      onOpenChange(false)
      onSuccess?.()
    } catch (err) {
      setError(describeError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <AppDrawerPortal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
          <div className="mx-auto mb-3 h-1.5 w-11 shrink-0 rounded-full bg-white/20" />
          <div className="mb-3 flex shrink-0 items-center justify-between">
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-zinc-200" />
              <Drawer.Title className="text-[17px] font-bold text-white">
                {t('Compte & synchro', 'Account & sync')}
              </Drawer.Title>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label={t('Fermer', 'Close')}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <Drawer.Description className="sr-only">
            {t('Connexion ou création de compte', 'Sign in or create an account')}
          </Drawer.Description>

          <form
            className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-5"
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <div className="flex rounded-full border border-white/[0.08] bg-white/[0.03] p-1 text-[13px] font-semibold">
              {(['login', 'register'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id)
                    setError(null)
                  }}
                  className={cn(
                    'h-10 flex-1 rounded-full transition-colors',
                    tab === id ? 'bg-white text-black' : 'text-zinc-400',
                  )}
                >
                  {id === 'login' ? t('Connexion', 'Sign in') : t('Créer un compte', 'Create account')}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t("Nom d'utilisateur", 'Username')}
              aria-label={t("Nom d'utilisateur", 'Username')}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={32}
              className={inputClass}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('Mot de passe', 'Password')}
              aria-label={t('Mot de passe', 'Password')}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              maxLength={128}
              className={inputClass}
            />
            {isRegister && (
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder={t("Code d'invitation", 'Invite code')}
                aria-label={t("Code d'invitation", 'Invite code')}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={inputClass}
              />
            )}

            {replacesDemo && (
              <p className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-[12px] leading-relaxed text-amber-200">
                {t(
                  'Les données de démo seront remplacées par celles de ton compte.',
                  'Demo data will be replaced by your account data.',
                )}
              </p>
            )}
            {error && (
              <p role="alert" className="px-1 text-[13px] text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-black transition-opacity active:scale-[0.98] disabled:opacity-30"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {isRegister
                ? t('Créer mon compte', 'Create my account')
                : t('Se connecter', 'Sign in')}
            </button>
            <p className="px-2 text-center text-[11px] leading-relaxed text-zinc-600">
              {t(
                "Tes données restent sur ton téléphone et se synchronisent automatiquement quand tu as du réseau.",
                'Your data stays on your phone and syncs automatically when online.',
              )}
            </p>
          </form>
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}
