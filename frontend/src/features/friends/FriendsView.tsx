import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, ChevronDown, RefreshCw, UsersRound, WifiOff } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { AuthDrawer } from '@/features/auth/AuthDrawer'
import { getExerciseById } from '@/data/exerciseCatalog'
import { getWorkoutColor } from '@/data/workoutColors'
import {
  apiFeed,
  apiFriends,
  type FeedWorkout,
  type FriendOut,
} from '@/lib/api.account'
import { useI18n } from '@/lib/i18n'
import { formatAgo } from '@/lib/sync'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'

const PAGE = 20

interface FriendsViewProps {
  onBack: () => void
}

function nameOf(p: { display_name: string | null; username: string }): string {
  return p.display_name?.trim() || p.username
}

function bestSet(sets: FeedWorkout['exercises'][number]['sets']) {
  let best: (typeof sets)[number] | null = null
  for (const s of sets) {
    if (!best || s.weightKg > best.weightKg || (s.weightKg === best.weightKg && s.reps > best.reps))
      best = s
  }
  return best
}

function Avatar({ name }: { name: string }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] text-sm font-bold text-white">
      {(name.charAt(0) || '?').toUpperCase()}
    </div>
  )
}

function FeedCard({ w }: { w: FeedWorkout }) {
  const { t, lang } = useI18n()
  const [open, setOpen] = useState(false)
  const color = getWorkoutColor(w.colorId)
  const exercises = open ? w.exercises : w.exercises.slice(0, 3)
  const date = new Date(w.startedAt)
  const dateLabel = Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
  return (
    <BentoBox span={2} className="p-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        data-testid="feed-card"
        className="flex w-full items-stretch gap-3 p-4 text-left"
      >
        <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: color.hex }} />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[12px] font-medium text-zinc-400">{nameOf(w)}</p>
              <p className="truncate text-[15px] font-bold text-white">{w.title}</p>
              <p className="text-[11px] text-zinc-500">
                {dateLabel} · {w.durationMinutes} min
              </p>
            </div>
            <ChevronDown
              className={cn('mt-1 h-4 w-4 shrink-0 text-zinc-600 transition-transform', open && 'rotate-180')}
            />
          </div>
          <ul className="space-y-1">
            {exercises.map((ex, i) => {
              const best = bestSet(ex.sets)
              return (
                <li key={`${ex.exerciseId}-${i}`} className="flex items-baseline justify-between gap-3 text-[12px]">
                  <span className="truncate text-zinc-300">
                    {getExerciseById(ex.exerciseId)?.name ?? ex.exerciseId}
                  </span>
                  {best && (
                    <span className="shrink-0 tabular-nums text-zinc-500">
                      {formatFrenchNumber(best.weightKg)} kg × {best.reps}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          {!open && w.exercises.length > 3 && (
            <p className="text-[11px] text-zinc-600">
              +{w.exercises.length - 3} {t('autres exercices', 'more exercises')}
            </p>
          )}
        </div>
      </button>
    </BentoBox>
  )
}

function Skeleton() {
  return (
    <div className="space-y-3" aria-busy="true" data-testid="friends-skeleton">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-24 animate-pulse rounded-[28px] bg-white/[0.04]" />
      ))}
    </div>
  )
}

export function FriendsView({ onBack }: FriendsViewProps) {
  const { t, lang } = useI18n()
  const { authUsername, dataMode } = useAppData()
  const [authOpen, setAuthOpen] = useState(false)
  const canUse = authUsername !== null && dataMode === 'real'

  const [friends, setFriends] = useState<FriendOut[]>([])
  const [feed, setFeed] = useState<FeedWorkout[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const [f, items] = await Promise.all([apiFriends(), apiFeed(PAGE)])
      setFriends(f)
      setFeed(items)
      setHasMore(items.length >= PAGE)
      setLoaded(true)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadMore = async () => {
    const last = feed[feed.length - 1]
    if (!last || loadingMore) return
    setLoadingMore(true)
    try {
      const items = await apiFeed(PAGE, last.startedAt)
      setFeed((prev) => [...prev, ...items.filter((i) => !prev.some((p) => p.id === i.id && p.username === i.username))])
      setHasMore(items.length >= PAGE)
    } catch {
      setFailed(true)
    } finally {
      setLoadingMore(false)
    }
  }

  useEffect(() => {
    if (canUse) void load()
  }, [canUse, load])

  const now = Date.now()

  return (
    <div className="space-y-4 pb-4">
      <header className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('Retour', 'Back')}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161a] text-white active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[21px] font-bold tracking-tight text-white">
          {t('Amis', 'Friends')}
        </h1>
        {canUse && (
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label={t('Actualiser', 'Refresh')}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-[#16161a] text-white active:scale-95 disabled:opacity-40"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </button>
        )}
      </header>

      {!canUse ? (
        <BentoBox span={2} className="space-y-3 p-5 text-center">
          <UsersRound className="mx-auto h-8 w-8 text-zinc-500" />
          <p className="text-[15px] font-semibold text-white">
            {t('Un compte est nécessaire', 'An account is required')}
          </p>
          <p className="text-[13px] leading-relaxed text-zinc-500">
            {dataMode === 'demo'
              ? t(
                  'Les amis ne sont pas disponibles en mode démo. Connecte-toi avec ton compte pour voir les séances de tes amis.',
                  'Friends are not available in demo mode. Sign in to see your friends’ workouts.',
                )
              : t(
                  'Connecte-toi pour voir les séances de tes amis et partager les tiennes.',
                  'Sign in to see your friends’ workouts and share yours.',
                )}
          </p>
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="h-11 w-full rounded-full bg-white text-[13px] font-semibold text-black active:scale-95"
          >
            {t('Se connecter', 'Sign in')}
          </button>
          <AuthDrawer open={authOpen} onOpenChange={setAuthOpen} replacesDemo={dataMode === 'demo'} />
        </BentoBox>
      ) : loading && !loaded ? (
        <Skeleton />
      ) : failed && !loaded ? (
        <BentoBox span={2} className="space-y-3 p-5 text-center">
          <WifiOff className="mx-auto h-7 w-7 text-zinc-500" />
          <p className="text-[13px] text-zinc-400">
            {t(
              'Impossible de charger tes amis (hors ligne ?).',
              'Could not load your friends (offline?).',
            )}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="h-10 rounded-full bg-white px-5 text-[13px] font-semibold text-black active:scale-95"
          >
            {t('Réessayer', 'Retry')}
          </button>
        </BentoBox>
      ) : (
        <>
          {friends.length > 0 && (
            <section className="space-y-2">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                {t('Mes amis', 'My friends')}
              </p>
              <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
                {friends.map((f) => (
                  <div key={f.username} className="flex items-center gap-3 px-4 py-3" data-testid="friend-row">
                    <Avatar name={nameOf(f)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-white">{nameOf(f)}</p>
                      <p className="text-xs text-zinc-500">
                        {f.workouts_last_30d} {t('séances / 30 j', 'workouts / 30 d')}
                        {f.last_workout_at && (
                          <> · {formatAgo(new Date(f.last_workout_at).getTime(), now, lang)}</>
                        )}
                      </p>
                    </div>
                  </div>
                ))}
              </BentoBox>
            </section>
          )}

          <section className="space-y-2">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
              {t('Séances récentes', 'Recent workouts')}
            </p>
            {feed.length === 0 ? (
              <BentoBox span={2} className="p-5 text-center">
                <p className="text-[13px] text-zinc-500">
                  {t('Aucune séance partagée pour l’instant', 'No shared workouts yet')}
                </p>
              </BentoBox>
            ) : (
              <>
                {feed.map((w) => (
                  <FeedCard key={`${w.username}:${w.id}`} w={w} />
                ))}
                {failed && (
                  <p className="px-1 text-center text-[12px] text-amber-300">
                    {t('Connexion perdue, réessaie.', 'Connection lost, try again.')}
                  </p>
                )}
                {hasMore && (
                  <button
                    type="button"
                    onClick={() => void loadMore()}
                    disabled={loadingMore}
                    className="h-11 w-full rounded-full border border-white/[0.1] text-[13px] font-medium text-zinc-300 active:scale-95 disabled:opacity-40"
                  >
                    {loadingMore ? t('Chargement…', 'Loading…') : t('Voir plus', 'Show more')}
                  </button>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
