import { useEffect, useState } from 'react'
import { ChevronRight, KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError, loadAuth, saveAuth } from '@/lib/api'
import { apiChangePassword, apiGetMe, apiPatchMe } from '@/lib/api.account'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

const inputClass =
  'h-11 w-full rounded-2xl border border-white/[0.08] bg-black/40 px-4 text-[14px] text-white outline-none placeholder:text-zinc-600 focus:border-white/30'

/**
 * Sharing toggle + password change. Rendered only when logged in (real mode).
 * `onOpenAdmin` opens the admin panel page (link shown only to admin accounts).
 */
export function AccountSection({ onOpenAdmin }: { onOpenAdmin: () => void }) {
  const { t } = useI18n()
  const [share, setShare] = useState<boolean | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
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
      setPwOpen(false)
      setCurrent('')
      setNext('')
      setConfirm('')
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

  return (
    <div className="space-y-3 border-t border-white/[0.06] pt-3">
      <button
        type="button"
        role="switch"
        aria-checked={share === true}
        disabled={share === null}
        onClick={() => void toggleShare()}
        className="flex w-full items-center justify-between gap-3 text-left disabled:opacity-50"
      >
        <span className="text-[13px] text-zinc-300">
          {t('Partager mes séances avec mes amis', 'Share my workouts with friends')}
        </span>
        <span
          className={cn(
            'relative h-6 w-11 shrink-0 rounded-full transition-colors',
            share ? 'bg-emerald-400' : 'bg-white/15',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all',
              share ? 'left-[22px]' : 'left-0.5',
            )}
          />
        </span>
      </button>

      <button
        type="button"
        onClick={() => setPwOpen((v) => !v)}
        className="flex items-center gap-2 text-[13px] text-zinc-400 active:opacity-70"
      >
        <KeyRound className="h-3.5 w-3.5" />
        {t('Changer le mot de passe', 'Change password')}
      </button>

      {isAdmin && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="flex w-full items-center gap-2 text-left text-[13px] text-zinc-400 active:opacity-70"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span className="flex-1">{t('Administration', 'Administration')}</span>
          <ChevronRight className="h-4 w-4 text-zinc-600" />
        </button>
      )}

      {pwOpen && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            placeholder={t('Mot de passe actuel', 'Current password')}
            aria-label={t('Mot de passe actuel', 'Current password')}
            autoComplete="current-password"
            className={inputClass}
          />
          <input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder={t('Nouveau mot de passe (8 min.)', 'New password (8 min.)')}
            aria-label={t('Nouveau mot de passe', 'New password')}
            autoComplete="new-password"
            className={inputClass}
          />
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={t('Confirmer le nouveau mot de passe', 'Confirm new password')}
            aria-label={t('Confirmer le mot de passe', 'Confirm password')}
            autoComplete="new-password"
            className={inputClass}
          />
          {mismatch && (
            <p className="px-1 text-[12px] text-amber-300">
              {t('Les mots de passe ne correspondent pas', 'Passwords do not match')}
            </p>
          )}
          {error && (
            <p role="alert" className="px-1 text-[12px] text-red-400">
              {error}
            </p>
          )}
          <Button
            size="md"
            fullWidth
            type="submit"
            disabled={!canSubmit}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('Valider le changement', 'Save password')}
          </Button>
        </form>
      )}
    </div>
  )
}
