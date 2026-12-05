import { Check, Eye, EyeOff, Globe, KeyRound, Loader2, UserRound } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { useServerAuthFlow, type AuthStep } from './useServerAuthFlow'

interface AuthDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Warn that the current demo data will be replaced by the account data. */
  replacesDemo?: boolean
  onSuccess?: () => void
}

// Theme-specific classes: the classic (Bento) copy of this file only differs here.
const ui = {
  input:
    'h-14 w-full rounded-2xl border border-outline-variant/50 bg-surface-container-lowest/40 px-4 text-[16px] text-on-surface outline-none placeholder:text-outline-variant focus:border-outline',
  label: 'block px-1 text-[12px] font-medium text-on-surface-variant',
  hint: 'px-1 text-[11px] leading-relaxed text-outline',
  error: 'px-1 text-[13px] text-error',
  link: 'text-[12px] font-medium text-primary active:opacity-70',
  tabs: 'flex rounded-full border border-outline-variant/50 bg-on-surface/[0.03] p-1 text-[13px] font-semibold',
  tabOn: 'bg-primary text-on-primary',
  tabOff: 'text-on-surface-variant',
  stepDone: 'bg-primary text-on-primary',
  stepCurrent: 'border-2 border-primary text-primary',
  stepTodo: 'border border-outline-variant text-outline',
  stepLabelOn: 'text-on-surface',
  stepLabelOff: 'text-outline',
  stepBar: 'bg-outline-variant/60',
  summary:
    'flex items-center justify-between gap-2 rounded-2xl bg-on-surface/[0.04] px-4 py-2.5 text-[12px] text-on-surface-variant',
  warning:
    'rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-[12px] leading-relaxed text-on-warning-container',
  footer: 'px-2 text-center text-[11px] leading-relaxed text-outline-variant',
  iconButton: 'absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-outline active:opacity-70',
  buttonSize: 'md' as const,
}

const STEPS: AuthStep[] = ['server', 'key', 'account']

export function AuthDrawer({ open, onOpenChange, replacesDemo, onSuccess }: AuthDrawerProps) {
  const { login, register } = useAppData()
  const { t } = useI18n()
  const [showKey, setShowKey] = useState(false)
  const flow = useServerAuthFlow({
    open,
    login,
    register,
    onDone: () => {
      toast.success(t('Connecté, synchronisation…', 'Signed in, syncing…'))
      onOpenChange(false)
      onSuccess?.()
    },
  })
  const { step, server, key, account } = flow
  const stepIndex = STEPS.indexOf(step)

  const stepNames: Record<AuthStep, string> = {
    server: t('Serveur', 'Server'),
    key: t('Clé', 'Key'),
    account: t('Compte', 'Account'),
  }

  const submit = () => {
    if (step === 'server' && server.canSubmit) void server.submit()
    else if (step === 'key' && key.canSubmit) void key.submit()
    else if (step === 'account' && account.canSubmit) void account.submit()
  }

  const summary = (icon: ReactNode, text: string, target: AuthStep, action: string) => (
    <div className={ui.summary}>
      <span className="flex min-w-0 items-center gap-2">
        {icon}
        <span className="truncate">{text}</span>
      </span>
      <button type="button" className={ui.link} onClick={() => flow.goTo(target)}>
        {action}
      </button>
    </div>
  )

  const serverSummary = summary(
    <Globe className="h-3.5 w-3.5 shrink-0" />,
    flow.serverLabel,
    'server',
    t('Changer', 'Change'),
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange} maxHeight="92dvh">
      <SheetHeader
        icon={UserRound}
        title={t('Compte & synchro', 'Account & sync')}
        description={t('Connexion à ton serveur Motion', 'Connect to your Motion server')}
      />

      <form
        className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-5"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {/* Progress: 1 Server - 2 Key - 3 Account */}
        <ol className="flex items-center gap-2 px-1 pb-1" aria-label={t('Étapes', 'Steps')}>
          {STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2 last:flex-none">
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                  i < stepIndex ? ui.stepDone : i === stepIndex ? ui.stepCurrent : ui.stepTodo,
                )}
                aria-current={i === stepIndex ? 'step' : undefined}
              >
                {i < stepIndex ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span
                className={cn(
                  'text-[12px] font-medium',
                  i <= stepIndex ? ui.stepLabelOn : ui.stepLabelOff,
                )}
              >
                {stepNames[s]}
              </span>
              {i < STEPS.length - 1 && <span className={cn('h-px flex-1', ui.stepBar)} />}
            </li>
          ))}
        </ol>

        {step === 'server' && (
          <div className="space-y-1.5">
            <label htmlFor="auth-server" className={ui.label}>
              {t('Adresse du serveur', 'Server address')}
            </label>
            <input
              id="auth-server"
              type="url"
              inputMode="url"
              value={server.value}
              onChange={(e) => server.set(e.target.value)}
              placeholder={flow.native ? '192.168.1.6:8088' : t('Ce serveur (laisser vide)', 'This server (leave empty)')}
              autoComplete="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              className={ui.input}
            />
            {server.invalid ? (
              <p role="alert" className={ui.error}>
                {server.invalid}
              </p>
            ) : (
              <p className={ui.hint}>
                {flow.native
                  ? t(
                      'IP et port de ton serveur sur le réseau local (ex. 192.168.1.6:8088), ou son adresse https://.',
                      'IP and port of your server on the local network (e.g. 192.168.1.6:8088), or its https:// address.',
                    )
                  : t(
                      'Laisse vide pour utiliser le serveur de cette page.',
                      'Leave empty to use this page’s server.',
                    )}
              </p>
            )}
          </div>
        )}

        {step === 'key' && (
          <>
            {serverSummary}
            <div className="space-y-1.5">
              <label htmlFor="auth-key" className={ui.label}>
                {t('Clé du serveur', 'Server key')}
              </label>
              <div className="relative">
                <input
                  id="auth-key"
                  type={showKey ? 'text' : 'password'}
                  value={key.value}
                  onChange={(e) => key.set(e.target.value)}
                  placeholder={t('Clé secrète', 'Secret key')}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoFocus
                  className={cn(ui.input, 'pr-12')}
                />
                <button
                  type="button"
                  className={ui.iconButton}
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? t('Masquer la clé', 'Hide key') : t('Afficher la clé', 'Show key')}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className={ui.hint}>
                {t(
                  'Demande-la à la personne qui gère le serveur. Elle n’est demandée qu’une fois sur ce téléphone.',
                  'Ask whoever runs the server. It is only asked once on this phone.',
                )}
              </p>
            </div>
          </>
        )}

        {step === 'account' && (
          <>
            {serverSummary}
            {summary(
              <KeyRound className="h-3.5 w-3.5 shrink-0" />,
              t('Clé du serveur validée', 'Server key accepted'),
              'key',
              t('Changer', 'Change'),
            )}
            <div className={ui.tabs}>
              {(['login', 'register'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => account.setTab(id)}
                  className={cn(
                    'h-10 flex-1 rounded-full transition-colors',
                    account.tab === id ? ui.tabOn : ui.tabOff,
                  )}
                >
                  {id === 'login' ? t('Connexion', 'Sign in') : t('Créer un compte', 'Create account')}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={account.username}
              onChange={(e) => {
                account.setUsername(e.target.value)
                flow.clearError()
              }}
              placeholder={t("Nom d'utilisateur", 'Username')}
              aria-label={t("Nom d'utilisateur", 'Username')}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={32}
              className={ui.input}
            />
            <input
              type="password"
              value={account.password}
              onChange={(e) => {
                account.setPassword(e.target.value)
                flow.clearError()
              }}
              placeholder={
                account.isRegister
                  ? t('Mot de passe (8 caractères min.)', 'Password (8 chars min.)')
                  : t('Mot de passe', 'Password')
              }
              aria-label={t('Mot de passe', 'Password')}
              autoComplete={account.isRegister ? 'new-password' : 'current-password'}
              maxLength={128}
              className={ui.input}
            />
            {account.isRegister && (
              <>
                <input
                  type="password"
                  value={account.confirmPassword}
                  onChange={(e) => {
                    account.setConfirmPassword(e.target.value)
                    flow.clearError()
                  }}
                  placeholder={t('Confirme le mot de passe', 'Confirm password')}
                  aria-label={t('Confirme le mot de passe', 'Confirm password')}
                  aria-invalid={account.passwordMismatch || undefined}
                  autoComplete="new-password"
                  maxLength={128}
                  className={ui.input}
                />
                {account.passwordMismatch && (
                  <p role="alert" className={ui.error}>
                    {t('Les deux mots de passe sont différents.', 'The passwords do not match.')}
                  </p>
                )}
              </>
            )}
            {replacesDemo && (
              <p className={ui.warning}>
                {t(
                  'Les données de démo seront remplacées par celles de ton compte.',
                  'Demo data will be replaced by your account data.',
                )}
              </p>
            )}
          </>
        )}

        {flow.error && (
          <p role="alert" className={ui.error}>
            {flow.error}
          </p>
        )}

        <Button
          size={ui.buttonSize}
          fullWidth
          type="submit"
          disabled={
            step === 'server' ? !server.canSubmit : step === 'key' ? !key.canSubmit : !account.canSubmit
          }
        >
          {flow.busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {step === 'server'
            ? t('Continuer', 'Continue')
            : step === 'key'
              ? t('Valider la clé', 'Check key')
              : account.isRegister
                ? t('Créer mon compte', 'Create my account')
                : t('Se connecter', 'Sign in')}
        </Button>
        <p className={ui.footer}>
          {t(
            'Tes données restent sur ton téléphone et se synchronisent automatiquement quand le serveur est joignable.',
            'Your data stays on your phone and syncs automatically when the server is reachable.',
          )}
        </p>
      </form>
    </Sheet>
  )
}
