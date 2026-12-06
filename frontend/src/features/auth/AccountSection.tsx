import { useEffect, useState } from 'react'
import { CircleAlert, KeyRound, Loader2, Lock, ShieldCheck, UsersRound } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, loadAuth, saveAuth } from '@/lib/api'
import { apiChangePassword, apiGetMe, apiPatchMe } from '@/lib/api.account'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/Button'
import { ListRow } from '@/components/ui/ListRow'
import { SwitchRow } from '@/components/ui/SettingRow'
import { Sheet, SheetActions, SheetHeader } from '@/components/ui/Sheet'
import { TextField } from '@/components/ui/TextField'
import { AdminPanelSheet } from '@/features/admin/AdminPanel'

/** Sharing switch + password change (in a sheet). Rendered only when logged in (real mode). */
export function AccountSection() {
  const { t } = useI18n()
  const [share, setShare] = useState<boolean | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    apiGetMe()
      .then((me) => {
        if (cancelled) return
        setShare(me.share_with_friends)
        setIsAdmin(me.is_admin === true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const toggleShare = async () => {
    if (share === null) return
    const value = !share
    setShare(value)
    try {
      await apiPatchMe({ share_with_friends: value })
    } catch {
      setShare(!value)
      toast.error(t('Impossible de modifier (hors ligne ?)', 'Could not update (offline?)'))
    }
  }

  const mismatch = confirm.length > 0 && confirm !== next
  const canSubmit = current.length > 0 && next.length >= 8 && confirm === next && !busy

  const submit = async () => {
    if (!canSubmit) return
    setBusy(true)
    setError(null)
    try {
      const tokenRes = await apiChangePassword(current, next)
      const auth = loadAuth()
      if (auth && tokenRes?.access_token) {
        saveAuth({
          ...auth,
          token: tokenRes.access_token,
          expiresAt: Date.now() + tokenRes.expires_in * 1000,
        })
      }
      toast.success(t('Mot de passe modifié', 'Password changed'))
      closePassword(false)
    } catch (err) {
      if (err instanceof ApiError && err.status === 400)
        setError(t('Mot de passe actuel incorrect', 'Current password is wrong'))
      else if (err instanceof ApiError && err.status === 429)
        setError(t('Trop de tentatives, réessaie plus tard', 'Too many attempts, try again later'))
      else if (err instanceof ApiError)
        setError(t(`Erreur serveur (${err.status})`, `Server error (${err.status})`))
      else setError(t('Serveur injoignable', 'Server unreachable'))
    } finally {
      setBusy(false)
    }
  }

  const closePassword = (open: boolean) => {
    setPwOpen(open)
    if (!open) {
      setCurrent('')
      setNext('')
      setConfirm('')
      setError(null)
    }
  }

  return (
    <>
      <div className="m3-list m3-list-high">
        <SwitchRow
          icon={UsersRound}
          label={t('Partager mes séances', 'Share my workouts')}
          description={t('Tes amis voient tes séances', 'Your friends see your workouts')}
          ariaLabel={t('Partager mes séances avec mes amis', 'Share my workouts with friends')}
          checked={share === true}
          disabled={share === null}
          onChange={() => void toggleShare()}
        />
        <ListRow
          icon={KeyRound}
          label={t('Changer le mot de passe', 'Change password')}
          onClick={() => setPwOpen(true)}
        />
        {isAdmin && (
          <ListRow
            icon={ShieldCheck}
            label={t('Administration', 'Administration')}
            description={t('Comptes, journal, clé du serveur', 'Accounts, log, server key')}
            chevron
            onClick={() => setAdminOpen(true)}
          />
        )}
      </div>

      {isAdmin && <AdminPanelSheet open={adminOpen} onOpenChange={setAdminOpen} />}

      <Sheet open={pwOpen} onOpenChange={closePassword} maxHeight="92dvh">
        <SheetHeader
          icon={KeyRound}
          title={t('Mot de passe', 'Password')}
          description={t(
            'Tes autres appareils seront déconnectés.',
            'Your other devices will be signed out.',
          )}
          showDescription
        />
        <form
          className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto pb-5"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <TextField
            label={t('Mot de passe actuel', 'Current password')}
            leadingIcon={Lock}
            revealable
            value={current}
            onChange={(v) => {
              setCurrent(v)
              setError(null)
            }}
            autoComplete="current-password"
          />
          <TextField
            label={t('Nouveau mot de passe', 'New password')}
            leadingIcon={KeyRound}
            revealable
            value={next}
            onChange={setNext}
            supportingText={t('8 caractères minimum', '8 characters minimum')}
            error={next.length > 0 && next.length < 8}
            autoComplete="new-password"
          />
          <TextField
            label={t('Confirmer le mot de passe', 'Confirm password')}
            leadingIcon={KeyRound}
            revealable
            value={confirm}
            onChange={setConfirm}
            error={mismatch ? t('Les mots de passe ne correspondent pas', 'Passwords do not match') : undefined}
            autoComplete="new-password"
          />
          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-m3-large bg-error-container px-4 py-3 text-on-error-container"
            >
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-body-medium">{error}</p>
            </div>
          )}
          <SheetActions className="mt-4">
            <Button variant="outlined" size="md" onClick={() => closePassword(false)}>
              {t('Annuler', 'Cancel')}
            </Button>
            <Button size="md" type="submit" disabled={!canSubmit}>
              {busy && <Loader2 className="h-5 w-5 animate-spin" />}
              {t('Valider', 'Save')}
            </Button>
          </SheetActions>
        </form>
      </Sheet>
    </>
  )
}
