import { CircleAlert, Globe, Info, KeyRound, Loader2, Lock, UserRound, type LucideIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ListItem } from '@/components/ui/ListItem'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { StepIndicator } from '@/components/ui/StepIndicator'
import { TextField } from '@/components/ui/TextField'
import { useServerAuthFlow, type AuthStep } from './useServerAuthFlow'

interface AuthDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Warn that the current demo data will be replaced by the account data. */
  replacesDemo?: boolean
  onSuccess?: () => void
}

const STEPS: AuthStep[] = ['server', 'key', 'account']

export function AuthDrawer({ open, onOpenChange, replacesDemo, onSuccess }: AuthDrawerProps) {
  const { login, register } = useAppData()
  const { t } = useI18n()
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

  /** A validated step, recalled as a list item with a "Change" action. */
  const doneItem = (icon: LucideIcon, headline: string, supporting: string, target: AuthStep) => {
    const Icon = icon
    return (
      <ListItem
        leading={
          <MaterialShape shape="circle" fill="fill-secondary-container" className="h-10 w-10 text-on-secondary-container">
            <Icon className="h-5 w-5" />
          </MaterialShape>
        }
        headline={headline}
        supporting={<span className="block truncate">{supporting}</span>}
        trailing={
          <Button variant="text" size="xs" onClick={() => flow.goTo(target)}>
            {t('Changer', 'Change')}
          </Button>
        }
      />
    )
  }

  const serverItem = doneItem(Globe, t('Serveur', 'Server'), flow.serverLabel, 'server')

  return (
    <Sheet open={open} onOpenChange={onOpenChange} maxHeight="92dvh">
      <SheetHeader
        icon={UserRound}
        title={t('Compte & synchro', 'Account & sync')}
        description={t('Connexion à ton serveur Motion', 'Connect to your Motion server')}
      />

      <form
        className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto pb-5"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <StepIndicator
          steps={STEPS.map((s) => stepNames[s])}
          current={stepIndex}
          label={t('Étapes', 'Steps')}
          onStepClick={(i) => flow.goTo(STEPS[i])}
          className="px-1"
        />

        {step === 'server' && (
          <TextField
            id="auth-server"
            label={t('Adresse du serveur', 'Server address')}
            leadingIcon={Globe}
            type="url"
            inputMode="url"
            value={server.value}
            onChange={server.set}
            placeholder={flow.native ? '192.168.1.50:8088' : t('Ce serveur (laisser vide)', 'This server (leave empty)')}
            autoComplete="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            error={server.invalid ?? undefined}
            supportingText={
              flow.native
                ? t(
                    'IP et port de ton serveur sur le réseau local (ex. 192.168.1.50:8088), ou son adresse https://.',
                    'IP and port of your server on the local network (e.g. 192.168.1.50:8088), or its https:// address.',
                  )
                : t(
                    'Laisse vide pour utiliser le serveur de cette page.',
                    'Leave empty to use this page’s server.',
                  )
            }
          />
        )}

        {step === 'key' && (
          <>
            <div className="m3-list">{serverItem}</div>
            <TextField
              id="auth-key"
              label={t('Clé du serveur', 'Server key')}
              leadingIcon={KeyRound}
              revealable
              value={key.value}
              onChange={key.set}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              supportingText={t(
                'Demande-la à la personne qui gère le serveur. Elle n’est demandée qu’une fois sur ce téléphone.',
                'Ask whoever runs the server. It is only asked once on this phone.',
              )}
            />
          </>
        )}

        {step === 'account' && (
          <>
            <div className="m3-list">
              {serverItem}
              {doneItem(KeyRound, t('Clé du serveur', 'Server key'), t('Validée', 'Accepted'), 'key')}
            </div>
            <SegmentedControl
              options={[
                { value: 'login', label: t('Connexion', 'Sign in') },
                { value: 'register', label: t('Créer un compte', 'Create account') },
              ]}
              value={account.tab}
              onChange={account.setTab}
            />
            <TextField
              label={t("Nom d'utilisateur", 'Username')}
              leadingIcon={UserRound}
              value={account.username}
              onChange={(v) => {
                account.setUsername(v)
                flow.clearError()
              }}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={32}
            />
            <TextField
              label={t('Mot de passe', 'Password')}
              leadingIcon={Lock}
              revealable
              value={account.password}
              onChange={(v) => {
                account.setPassword(v)
                flow.clearError()
              }}
              supportingText={account.isRegister ? t('8 caractères minimum', '8 characters minimum') : undefined}
              autoComplete={account.isRegister ? 'new-password' : 'current-password'}
              maxLength={128}
            />
            {account.isRegister && (
              <TextField
                label={t('Confirme le mot de passe', 'Confirm password')}
                leadingIcon={Lock}
                revealable
                value={account.confirmPassword}
                onChange={(v) => {
                  account.setConfirmPassword(v)
                  flow.clearError()
                }}
                error={
                  account.passwordMismatch
                    ? t('Les deux mots de passe sont différents.', 'The passwords do not match.')
                    : undefined
                }
                autoComplete="new-password"
                maxLength={128}
              />
            )}
            {replacesDemo && (
              <div className="flex items-start gap-3 rounded-m3-large bg-tertiary-container px-4 py-3 text-on-tertiary-container">
                <Info className="mt-0.5 h-5 w-5 shrink-0" />
                <p className="text-body-medium">
                  {t(
                    'Les données de démo seront remplacées par celles de ton compte.',
                    'Demo data will be replaced by your account data.',
                  )}
                </p>
              </div>
            )}
          </>
        )}

        {flow.error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-m3-large bg-error-container px-4 py-3 text-on-error-container"
          >
            <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="text-body-medium">{flow.error}</p>
          </div>
        )}

        <Button
          size="md"
          fullWidth
          type="submit"
          disabled={
            step === 'server' ? !server.canSubmit : step === 'key' ? !key.canSubmit : !account.canSubmit
          }
        >
          {flow.busy && <Loader2 className="h-5 w-5 animate-spin" />}
          {step === 'server'
            ? t('Continuer', 'Continue')
            : step === 'key'
              ? t('Valider la clé', 'Check key')
              : account.isRegister
                ? t('Créer mon compte', 'Create my account')
                : t('Se connecter', 'Sign in')}
        </Button>
        <p className="px-4 text-center text-body-small text-on-surface-variant">
          {t(
            'Tes données restent sur ton téléphone et se synchronisent automatiquement quand le serveur est joignable.',
            'Your data stays on your phone and syncs automatically when the server is reachable.',
          )}
        </p>
      </form>
    </Sheet>
  )
}
