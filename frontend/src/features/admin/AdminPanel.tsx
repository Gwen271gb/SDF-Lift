import { useCallback, useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  Ban,
  CircleAlert,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ServerCog,
  Trash2,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { MaterialShape } from '@/components/ui/MaterialShape'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PageHeader } from '@/components/ui/PageHeader'
import { TextField } from '@/components/ui/TextField'
import { ApiError, loadAuth, saveAuth, saveServerKey } from '@/lib/api'
import {
  apiAdminChangeServerKey,
  apiAdminDeleteUser,
  apiAdminLog,
  apiAdminResetPassword,
  apiAdminSetDisabled,
  apiAdminUnlock,
  apiAdminUsers,
  adminPasswordWaitSeconds,
  formatAdminWait,
  isAdminLocked,
  useAdminPasswordWait,
  isAdminUnlocked,
  lockAdmin,
  type AdminLogEntry,
  type AdminUser,
} from '@/lib/api.admin'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

type Tab = 'users' | 'log' | 'server'

/**
 * Admin panel (Profile > Administration), a full page shown only to admin accounts. The password
 * is asked again before anything is shown (10-minute unlock, kept in memory only).
 */
export function AdminPanelView({ onBack }: { onBack: () => void }) {
  const { t } = useI18n()
  const [unlocked, setUnlocked] = useState(isAdminUnlocked)
  const [tab, setTab] = useState<Tab>('users')

  /** Every request error goes through here: an expired unlock brings the password back. */
  const handleError = useCallback(
    (err: unknown) => {
      if (isAdminLocked(err)) {
        setUnlocked(false)
        toast.message(t('Session admin expirée : retape ton mot de passe', 'Admin session expired: type your password again'))
        return
      }
      if (err instanceof ApiError && err.status === 429) {
        toast.error(t('Trop de tentatives, réessaie plus tard', 'Too many attempts, try again later'))
        return
      }
      toast.error(
        err instanceof ApiError
          ? t(`Erreur serveur (${err.status})`, `Server error (${err.status})`)
          : t('Serveur injoignable', 'Server unreachable'),
      )
    },
    [t],
  )

  return (
    <div className="space-y-4 pb-4">
      <PageHeader
        title={t('Administration', 'Administration')}
        subtitle={t('Comptes de ce serveur Motion', 'Accounts on this Motion server')}
        onBack={onBack}
      />
      <div className="space-y-4">
        {!unlocked ? (
          <UnlockForm onUnlocked={() => setUnlocked(true)} />
        ) : (
          <>
            <SegmentedControl<Tab>
              layoutId="admin-tab-pill"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'users', label: t('Comptes', 'Accounts') },
                { value: 'log', label: t('Journal', 'Log') },
                { value: 'server', label: t('Serveur', 'Server') },
              ]}
            />
            {tab === 'users' && <UsersTab onError={handleError} />}
            {tab === 'log' && <LogTab onError={handleError} />}
            {tab === 'server' && <ServerTab onError={handleError} onLocked={() => setUnlocked(false)} />}
            <Button
              variant="outlined"
              size="sm"
              icon={Lock}
              fullWidth
              onClick={() => {
                lockAdmin()
                setUnlocked(false)
              }}
            >
              {t('Verrouiller le panneau', 'Lock the panel')}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

function ErrorBox({ children }: { children: string }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-m3-large bg-error-container px-4 py-3 text-on-error-container">
      <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
      <p className="text-body-medium">{children}</p>
    </div>
  )
}

/** Expressive shape bubble that pops in when its content changes (lock ↔ blocked). */
function ShapeBubble({ blocked, size }: { blocked: boolean; size: 'md' | 'lg' }) {
  const reduce = useReducedMotion()
  const lg = size === 'lg'
  return (
    <motion.span
      key={blocked ? 'blocked' : 'locked'}
      className="inline-flex shrink-0"
      initial={reduce ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={springs.fastSpatial}
    >
      <MaterialShape
        shape={blocked ? 'softBurst' : 'cookie9'}
        rotate={blocked ? 20 : -12}
        fill={blocked ? 'fill-error' : 'fill-primary-container'}
        className={cn(lg ? 'h-24 w-24' : 'h-14 w-14', blocked ? 'text-on-error' : 'text-on-primary-container')}
      >
        {blocked ? <Ban className={lg ? 'h-10 w-10' : 'h-7 w-7'} /> : <Lock className={lg ? 'h-10 w-10' : 'h-7 w-7'} />}
      </MaterialShape>
    </motion.span>
  )
}

function WaitCountdown({ seconds, className }: { seconds: number; className?: string }) {
  const { t } = useI18n()
  return (
    <p className={cn('tabular-nums text-error', className)} aria-label={t(`${seconds} secondes`, `${seconds} seconds`)}>
      {formatAdminWait(seconds)}
    </p>
  )
}

/** Impossible-to-miss notice (server key form) while the server refuses admin password tries. */
function PasswordBlocked({ seconds }: { seconds: number }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="flex items-center gap-4 rounded-m3-extra-large bg-error-container p-4 text-on-error-container">
      <ShapeBubble blocked size="md" />
      <div className="min-w-0 flex-1">
        <p className="text-title-large-emphasized">{t('Trop d’essais ratés', 'Too many wrong tries')}</p>
        <p className="text-body-medium">{t('Impossible de réessayer pour l’instant.', 'You cannot try again for now.')}</p>
      </div>
      <WaitCountdown seconds={seconds} className="text-headline-medium-emphasized text-on-error-container" />
    </div>
  )
}

function UnlockForm({ onUnlocked }: { onUnlocked: () => void }) {
  const { t } = useI18n()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const wait = useAdminPasswordWait()

  const submit = async () => {
    if (!password || busy || adminPasswordWaitSeconds() > 0) return
    setBusy(true)
    setError(null)
    try {
      await apiAdminUnlock(password)
      setPassword('')
      onUnlocked()
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setError(t('Mot de passe incorrect', 'Wrong password'))
      else if (err instanceof ApiError && err.status === 429) setPassword('') // PasswordBlocked takes over
      else if (err instanceof ApiError && err.status === 403)
        setError(t('Ce compte n’est plus administrateur.', 'This account is no longer an admin.'))
      else setError(t('Serveur injoignable', 'Server unreachable'))
    } finally {
      setBusy(false)
    }
  }

  const blocked = wait > 0
  return (
    <form
      className="space-y-[3px]"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      {/* Hero, as the Profile one: big Expressive shape, then the form in a second card. */}
      <div
        role={blocked ? 'alert' : undefined}
        className={cn(
          'flex flex-col items-center gap-2 rounded-t-[32px] rounded-b-[6px] px-5 pb-6 pt-8 text-center transition-colors duration-m3-medium-2',
          blocked ? 'bg-error-container/40' : 'bg-surface-container',
        )}
      >
        <ShapeBubble blocked={blocked} size="lg" />
        <p className="mt-2 text-headline-small-emphasized text-on-surface">
          {blocked ? t('Trop d’essais ratés', 'Too many wrong tries') : t('Panneau verrouillé', 'Panel locked')}
        </p>
        <p className="max-w-[18rem] text-body-medium text-on-surface-variant">
          {blocked
            ? t('Impossible de réessayer pour l’instant.', 'You cannot try again for now.')
            : t(
                'Retape ton mot de passe pour ouvrir le panneau. Il reste ouvert 10 minutes.',
                'Type your password again to open the panel. It stays open for 10 minutes.',
              )}
        </p>
        {blocked && <WaitCountdown seconds={wait} className="text-display-medium-emphasized" />}
      </div>
      <div className="space-y-3 rounded-t-[6px] rounded-b-[32px] bg-surface-container p-4">
        <TextField
          label={t('Mot de passe', 'Password')}
          leadingIcon={Lock}
          revealable
          value={password}
          disabled={blocked}
          onChange={(v) => {
            setPassword(v)
            setError(null)
          }}
          autoComplete="current-password"
        />
        {error && !blocked && <ErrorBox>{error}</ErrorBox>}
        <Button type="submit" size="md" fullWidth disabled={!password || busy || blocked}>
          {busy && <Loader2 className="h-5 w-5 animate-spin" />}
          {t('Déverrouiller', 'Unlock')}
        </Button>
      </div>
    </form>
  )
}

function useRelativeTime() {
  const { t, lang } = useI18n()
  return (ms: number | null) => {
    if (!ms) return t('jamais', 'never')
    const minutes = Math.round((Date.now() - ms) / 60000)
    if (minutes < 2) return t('à l’instant', 'just now')
    if (minutes < 60) return t(`il y a ${minutes} min`, `${minutes} min ago`)
    const hours = Math.round(minutes / 60)
    if (hours < 24) return t(`il y a ${hours} h`, `${hours} h ago`)
    const days = Math.round(hours / 24)
    if (days < 30) return t(`il y a ${days} j`, `${days} d ago`)
    return new Date(ms).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR')
  }
}

async function copyText(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(done)
  } catch {
    toast.message(text)
  }
}

function UsersTab({ onError }: { onError: (err: unknown) => void }) {
  const { t, lang } = useI18n()
  const relative = useRelativeTime()
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [openId, setOpenId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [tempPassword, setTempPassword] = useState<{ username: string; password: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState('')

  const reload = useCallback(() => {
    apiAdminUsers().then(setUsers).catch(onError)
  }, [onError])

  useEffect(reload, [reload])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    try {
      await action()
      reload()
    } catch (err) {
      onError(err)
    } finally {
      setBusy(false)
    }
  }

  if (users === null) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-on-surface-variant" />
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <p className="text-label-large text-on-surface-variant">
          {users.length} {t(users.length > 1 ? 'comptes' : 'compte', users.length !== 1 ? 'accounts' : 'account')}
        </p>
        <Button variant="text" size="xs" icon={RefreshCw} onClick={reload}>
          {t('Actualiser', 'Refresh')}
        </Button>
      </div>

      {tempPassword && (
        <div className="space-y-2 rounded-m3-large bg-tertiary-container p-4 text-on-tertiary-container">
          <p className="text-title-small">
            {t(`Mot de passe temporaire de ${tempPassword.username}`, `Temporary password for ${tempPassword.username}`)}
          </p>
          <p className="select-all font-mono text-title-medium">{tempPassword.password}</p>
          <p className="text-body-small">
            {t(
              'Affiché une seule fois. Donne-le à la personne : elle pourra le changer dans Profil › Changer le mot de passe.',
              'Shown only once. Give it to the person: they can change it in Profile › Change password.',
            )}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="tonal"
              icon={Copy}
              onClick={() => void copyText(tempPassword.password, t('Copié', 'Copied'))}
            >
              {t('Copier', 'Copy')}
            </Button>
            <Button size="sm" variant="text" className="text-on-tertiary-container" onClick={() => setTempPassword(null)}>
              {t('Masquer', 'Hide')}
            </Button>
          </div>
        </div>
      )}

      <ul className="space-y-2">
        {users.map((u) => {
          const expanded = openId === u.id
          return (
            <li key={u.id} className="overflow-hidden rounded-m3-large bg-surface-container-high">
              <button
                type="button"
                onClick={() => {
                  setOpenId(expanded ? null : u.id)
                  setConfirmDelete('')
                }}
                className="state-layer flex w-full items-center gap-3 px-4 py-3 text-left"
                aria-expanded={expanded}
              >
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-title-medium',
                    u.disabled ? 'bg-error-container text-on-error-container' : 'bg-primary-container text-on-primary-container',
                  )}
                >
                  {(u.display_name || u.username).charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-body-large text-on-surface">{u.display_name || u.username}</span>
                    {u.is_you && <Badge>{t('Toi', 'You')}</Badge>}
                    {u.is_admin && <Badge tone="primary">Admin</Badge>}
                    {u.disabled && <Badge tone="error">{t('Suspendu', 'Suspended')}</Badge>}
                  </span>
                  <span className="block truncate text-body-small text-on-surface-variant tabular-nums">
                    @{u.username} · {u.workouts} {t(u.workouts > 1 ? 'séances' : 'séance', u.workouts === 1 ? 'workout' : 'workouts')} · {t('vu', 'seen')} {relative(u.last_seen_at)}
                  </span>
                </span>
              </button>

              {expanded && (
                <div className="space-y-2 border-t border-outline-variant/40 px-4 py-3">
                  <p className="text-body-small text-on-surface-variant">
                    {t('Créé le', 'Created on')} {new Date(u.created_at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR')}
                  </p>
                  {u.is_you ? (
                    <p className="text-body-medium text-on-surface-variant">
                      {t(
                        'Ton propre compte : change ton mot de passe depuis Profil.',
                        'Your own account: change your password from Profile.',
                      )}
                    </p>
                  ) : u.is_admin ? (
                    <p className="text-body-small text-on-surface-variant">
                      {t(
                        'Un autre admin se gère sur le serveur : retire d’abord son rôle (remove-admin).',
                        'Another admin is managed on the server: remove their role first (remove-admin).',
                      )}
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="tonal"
                          icon={KeyRound}
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              const res = await apiAdminResetPassword(u.id)
                              setTempPassword({ username: res.username, password: res.temporary_password })
                              setOpenId(null)
                            })
                          }
                        >
                          {t('Réinitialiser le mot de passe', 'Reset password')}
                        </Button>
                        <Button
                          size="sm"
                          variant={u.disabled ? 'success' : 'outlined'}
                          icon={u.disabled ? UserCheck : Ban}
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await apiAdminSetDisabled(u.id, !u.disabled)
                              toast.success(
                                u.disabled
                                  ? t(`${u.username} réactivé`, `${u.username} reactivated`)
                                  : t(`${u.username} suspendu`, `${u.username} suspended`),
                              )
                            })
                          }
                        >
                          {u.disabled ? t('Réactiver', 'Reactivate') : t('Suspendre', 'Suspend')}
                        </Button>
                      </div>
                        <div className="space-y-2 rounded-m3-medium bg-error-container/40 p-3">
                          <p className="text-body-small text-on-surface">
                            {t(
                              `Supprimer le compte et toutes ses données. Tape « ${u.username} » pour confirmer.`,
                              `Delete the account and all its data. Type "${u.username}" to confirm.`,
                            )}
                          </p>
                          <TextField
                            label={t('Nom du compte', 'Account name')}
                            value={confirmDelete}
                            onChange={setConfirmDelete}
                            autoComplete="off"
                          />
                          <Button
                            size="sm"
                            variant="error"
                            icon={Trash2}
                            disabled={busy || confirmDelete.trim().toLowerCase() !== u.username}
                            onClick={() =>
                              void run(async () => {
                                await apiAdminDeleteUser(u.id, confirmDelete)
                                toast.success(t(`${u.username} supprimé`, `${u.username} deleted`))
                                setOpenId(null)
                                setConfirmDelete('')
                              })
                            }
                          >
                            {t('Supprimer définitivement', 'Delete permanently')}
                          </Button>
                        </div>
                    </>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Badge({ children, tone = 'neutral' }: { children: string; tone?: 'neutral' | 'primary' | 'error' }) {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-0.5 text-label-small',
        tone === 'primary' && 'bg-primary text-on-primary',
        tone === 'error' && 'bg-error text-on-error',
        tone === 'neutral' && 'bg-surface-container-highest text-on-surface-variant',
      )}
    >
      {children}
    </span>
  )
}

const ACTION_LABELS: Record<string, [string, string]> = {
  unlock: ['Ouverture du panneau', 'Panel unlocked'],
  unlock_failed: ['Mot de passe admin erroné', 'Wrong admin password'],
  reset_password: ['Mot de passe réinitialisé', 'Password reset'],
  disable: ['Compte suspendu', 'Account suspended'],
  enable: ['Compte réactivé', 'Account reactivated'],
  delete: ['Compte supprimé', 'Account deleted'],
  server_key: ['Clé du serveur changée', 'Server key changed'],
  server_key_reset: ['Clé du serveur remise à celle du .env', 'Server key reset to .env'],
  make_admin: ['Rôle admin donné', 'Admin role granted'],
  remove_admin: ['Rôle admin retiré', 'Admin role removed'],
}

function LogTab({ onError }: { onError: (err: unknown) => void }) {
  const { t, isEn } = useI18n()
  const [entries, setEntries] = useState<AdminLogEntry[] | null>(null)

  useEffect(() => {
    apiAdminLog(200).then(setEntries).catch(onError)
  }, [onError])

  if (entries === null) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-on-surface-variant" />
      </div>
    )
  }
  if (entries.length === 0) {
    return <p className="px-1 text-body-medium text-on-surface-variant">{t('Aucune action pour l’instant.', 'No actions yet.')}</p>
  }
  return (
    <ul className="m3-list m3-list-high">
      {entries.map((e, i) => {
        const label = ACTION_LABELS[e.action]
        return (
          <li key={`${e.at}-${i}`} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="text-body-large text-on-surface">
                {label ? (isEn ? label[1] : label[0]) : e.action}
                {e.target ? <span className="text-on-surface-variant"> · @{e.target}</span> : null}
              </p>
              <p className="truncate text-body-small text-on-surface-variant">
                {e.admin_username === '(server)' ? t('sur le serveur', 'on the server') : `@${e.admin_username}`}
                {e.ip ? ` · ${e.ip}` : ''}
              </p>
            </div>
            <span className="shrink-0 text-label-medium text-on-surface-variant tabular-nums">
              {new Date(e.at).toLocaleString(isEn ? 'en-GB' : 'fr-FR', {
                day: '2-digit',
                month: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function ServerTab({ onError, onLocked }: { onError: (err: unknown) => void; onLocked: () => void }) {
  const { t } = useI18n()
  const [password, setPassword] = useState('')
  const [customKey, setCustomKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [newKey, setNewKey] = useState<string | null>(null)
  const wait = useAdminPasswordWait()

  const keyTooShort = customKey.trim().length > 0 && customKey.trim().length < 16

  const submit = async () => {
    if (!password || keyTooShort || busy || adminPasswordWaitSeconds() > 0) return
    setBusy(true)
    setError(null)
    try {
      const res = await apiAdminChangeServerKey(password, customKey)
      // This device keeps working: new key and new session saved right away.
      saveServerKey(res.server_key)
      const auth = loadAuth()
      if (auth) saveAuth({ ...auth, token: res.access_token, expiresAt: Date.now() + res.expires_in * 1000 })
      setNewKey(res.server_key)
      setPassword('')
      setCustomKey('')
      // The admin unlock was tied to the old key.
      lockAdmin()
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setError(t('Mot de passe incorrect', 'Wrong password'))
      else if (err instanceof ApiError && err.status === 422)
        setError(t('La clé doit faire au moins 16 caractères', 'The key must be at least 16 characters'))
      else if (err instanceof ApiError && err.status === 429) setPassword('') // PasswordBlocked takes over
      else onError(err)
    } finally {
      setBusy(false)
    }
  }

  if (newKey) {
    return (
      <div className="space-y-3 rounded-m3-large bg-tertiary-container p-4 text-on-tertiary-container">
        <p className="text-title-small">{t('Nouvelle clé du serveur', 'New server key')}</p>
        <p className="select-all break-all font-mono text-title-medium">{newKey}</p>
        <p className="text-body-small">
          {t(
            'Tous les autres appareils sont déconnectés : envoie cette clé à tes amis, ils la taperont à la reconnexion. Cet appareil reste connecté.',
            'Every other device is signed out: send this key to your friends, they will type it when signing in again. This device stays signed in.',
          )}
        </p>
        <div className="flex gap-2">
          <Button size="sm" variant="tonal" icon={Copy} onClick={() => void copyText(newKey, t('Copié', 'Copied'))}>
            {t('Copier', 'Copy')}
          </Button>
          <Button size="sm" variant="text" className="text-on-tertiary-container" onClick={onLocked}>
            {t('Terminé', 'Done')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <div className="flex items-start gap-3 rounded-m3-large bg-surface-container-high p-4">
        <ServerCog className="mt-0.5 h-5 w-5 shrink-0 text-on-surface-variant" />
        <p className="text-body-medium text-on-surface-variant">
          {t(
            'Changer la clé du serveur déconnecte tous les autres appareils. Laisse le champ vide pour générer une clé aléatoire.',
            'Changing the server key signs out every other device. Leave the field empty to generate a random key.',
          )}
        </p>
      </div>
      <TextField
        label={t('Nouvelle clé (facultatif)', 'New key (optional)')}
        leadingIcon={KeyRound}
        value={customKey}
        onChange={setCustomKey}
        supportingText={t('16 caractères minimum', '16 characters minimum')}
        error={keyTooShort}
        autoComplete="off"
      />
      {wait > 0 && <PasswordBlocked seconds={wait} />}
      <TextField
        label={t('Ton mot de passe', 'Your password')}
        leadingIcon={Lock}
        revealable
        value={password}
        disabled={wait > 0}
        onChange={(v) => {
          setPassword(v)
          setError(null)
        }}
        autoComplete="current-password"
      />
      {error && wait === 0 && <ErrorBox>{error}</ErrorBox>}
      <Button
        type="submit"
        size="md"
        variant="error"
        fullWidth
        disabled={!password || keyTooShort || busy || wait > 0}
      >
        {busy && <Loader2 className="h-5 w-5 animate-spin" />}
        {t('Changer la clé du serveur', 'Change the server key')}
      </Button>
    </form>
  )
}
