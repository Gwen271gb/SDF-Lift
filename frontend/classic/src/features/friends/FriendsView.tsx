import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, RefreshCw, UsersRound, WifiOff } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { WeekCalendar } from '@/components/workout/WeekCalendar'
import { AuthDrawer } from '@/features/auth/AuthDrawer'
import { getExerciseById } from '@/data/exerciseCatalog'
import { getWorkoutColor } from '@/data/workoutColors'
import {
  apiFeed,
  apiFriends,
  type FeedWorkout,
  type FriendOut,
} from '@/lib/api.account'
import { useUserAvatar } from '@/lib/avatar'
import { useI18n } from '@/lib/i18n'
import { formatAgo } from '@/lib/sync'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import { MonthlyDotCalendarCard } from '@/features/home/MonthlyDotCalendarCard'
import type { LoggedWorkout } from '@/types/workout'
import {
  dayKey,
  dayOf,
  useFriendCalendar,
  weekOffsetOf,
  weekStartAt,
} from '../../../../src/lib/weekNavigation'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { SectionTitle } from '@/components/ui/SectionTitle'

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

/** A friend's profile picture, else their initial. */
function Avatar({
  person,
}: {
  person: { username: string; display_name: string | null; avatar_version?: number | null }
}) {
  const image = useUserAvatar(person.username, person.avatar_version)
  if (image) {
    return (
      <img
        src={image}
        alt=""
        draggable={false}
        className="h-10 w-10 shrink-0 rounded-full border border-white/10 object-cover"
      />
    )
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] text-sm font-bold text-white">
      {(nameOf(person).charAt(0) || '?').toUpperCase()}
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

function exerciseName(id: string) {
  return getExerciseById(id)?.name ?? id
}

function longDate(iso: string, lang: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const label = date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** A workout of the selected day in a friend's calendar, like the home week card. */
function FriendDayCard({ w, onOpen }: { w: FeedWorkout; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-testid="friend-day-workout"
      className="relative flex w-full items-center gap-2 overflow-hidden rounded-[16px] border border-white/[0.06] bg-black/45 py-2.5 pr-2 pl-4 text-left transition-transform active:scale-[0.99]"
    >
      <span
        aria-hidden="true"
        className="absolute top-0 bottom-0 left-0 w-[3.5px]"
        style={{ backgroundColor: getWorkoutColor(w.colorId).hex }}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold text-white">{w.title}</span>
        <span className="mt-0.5 block truncate text-[11px] text-zinc-500">
          {w.exercises.map((ex) => exerciseName(ex.exerciseId)).join(', ')}
        </span>
      </span>
      <span className="shrink-0 text-[11px] tabular-nums text-zinc-500">{w.durationMinutes} min</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600" />
    </button>
  )
}

/** Detail of a friend's workout: key figures, then every exercise with its sets. */
function FriendWorkoutView({ w, onBack }: { w: FeedWorkout; onBack: () => void }) {
  const { t, lang } = useI18n()
  let sets = 0
  let liftedKg = 0
  for (const ex of w.exercises) {
    for (const s of ex.sets) {
      sets += 1
      liftedKg += s.weightKg * s.reps
    }
  }
  const stats = [
    { label: t('Durée', 'Duration'), value: `${w.durationMinutes} min` },
    { label: t('Séries', 'Sets'), value: String(sets) },
    {
      label: 'Volume',
      value:
        liftedKg >= 1000
          ? `${formatFrenchNumber(Math.round(liftedKg / 100) / 10)} t`
          : `${formatFrenchNumber(Math.round(liftedKg))} kg`,
    },
  ]
  const typeLabel = (type?: string) =>
    type === 'warmup' ? t('échauffement', 'warm-up') : type === 'dropset' ? t('dégressive', 'drop set') : null
  return (
    <div className="space-y-4 pb-4">
      <PageHeader
        title={w.title}
        size="sm"
        subtitle={`${nameOf(w)} · ${longDate(w.startedAt, lang)}`}
        onBack={onBack}
      />
      <BentoBox span={2} className="grid grid-cols-3 gap-2 p-4">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <p className="text-[11px] text-zinc-500">{s.label}</p>
            <p className="truncate text-[17px] font-bold tabular-nums text-white">{s.value}</p>
          </div>
        ))}
      </BentoBox>
      <section className="space-y-2">
        <SectionTitle variant="overline">{t('Détail des séries', 'Set details')}</SectionTitle>
        {w.exercises.map((ex, i) => (
          <BentoBox key={`${ex.exerciseId}-${i}`} span={2} className="space-y-2 p-4">
            <p className="truncate text-[14px] font-semibold text-white">{exerciseName(ex.exerciseId)}</p>
            <ul className="space-y-1">
              {ex.sets.map((set, idx) => (
                <li key={idx} className="flex items-baseline justify-between gap-3 text-[12px]">
                  <span className="text-zinc-500">
                    {idx + 1}
                    {typeLabel(set.type) && <span className="text-zinc-600"> · {typeLabel(set.type)}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-zinc-300">
                    {formatFrenchNumber(set.weightKg)} kg × {set.reps}
                  </span>
                </li>
              ))}
            </ul>
          </BentoBox>
        ))}
      </section>
    </div>
  )
}

/** A friend's workout in the shape of my own, for the widgets made for mine. */
function toLogged(w: FeedWorkout): LoggedWorkout {
  return {
    id: w.id,
    title: w.title,
    colorId: w.colorId,
    startedAt: w.startedAt,
    durationMinutes: w.durationMinutes,
    entries: w.exercises.map((ex) => ({
      exerciseId: ex.exerciseId,
      sets: ex.sets.map((set, i) => ({ id: String(i), weightKg: set.weightKg, reps: set.reps, setType: set.type })),
    })),
  }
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
  const { authUsername, dataMode, referenceNow, settings } = useAppData()
  const [authOpen, setAuthOpen] = useState(false)
  const canUse = authUsername !== null && dataMode === 'real'

  const [friends, setFriends] = useState<FriendOut[]>([])
  const [feed, setFeed] = useState<FeedWorkout[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [loaded, setLoaded] = useState(false)
  /** Sub-pages: a friend's calendar, and a workout's detail opened from it. */
  const [friendId, setFriendId] = useState<string | null>(null)
  const [workout, setWorkout] = useState<FeedWorkout | null>(null)
  const calendar = useFriendCalendar<FeedWorkout>({
    fetchPage: apiFeed,
    referenceNow,
    weekStartsOn: settings.weekStartsOn,
  })
  const friendLogs = useMemo(() => calendar.items.map(toLogged), [calendar.items])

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
  const friend = friends.find((f) => f.username === friendId) ?? null

  if (workout) return <FriendWorkoutView w={workout} onBack={() => setWorkout(null)} />

  // A friend's page: their workouts in a week calendar.
  if (friend) {
    return (
      <div className="space-y-4 pb-4">
        <PageHeader
          title={nameOf(friend)}
          subtitle={`@${friend.username}`}
          onBack={() => setFriendId(null)}
          actions={
            <IconButton
              icon={RefreshCw}
              label={t('Actualiser', 'Refresh')}
              onClick={() => {
                void load()
                calendar.reload()
              }}
              disabled={calendar.loading}
              iconClassName={cn('h-4 w-4', calendar.loading && 'animate-spin')}
            />
          }
        />
        <BentoBox span={2} className="flex items-center gap-3 p-4">
          <Avatar person={friend} />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-zinc-300">
              {friend.workouts_last_30d} {t('séances / 30 j', 'workouts / 30 d')}
            </p>
            {friend.last_workout_at && (
              <p className="text-xs text-zinc-500">
                {t('Dernière séance', 'Last workout')} ·{' '}
                {formatAgo(new Date(friend.last_workout_at).getTime(), now, lang)}
              </p>
            )}
          </div>
        </BentoBox>
        <section className="space-y-2">
          <SectionTitle variant="overline">{t('Ses séances', 'Their workouts')}</SectionTitle>
          {/* Months at a glance; tapping a week shows it in the week calendar below. Above
              it, the month grid does not move when that week changes height. */}
          <MonthlyDotCalendarCard
            workouts={calendar.username === friend.username ? friendLogs : []}
            showGoal={false}
            selectedWeekKey={dayKey(weekStartAt(calendar.weekOffset, referenceNow, settings.weekStartsOn))}
            onSelectWeek={(key) =>
              calendar.setWeekOffset(weekOffsetOf(dayOf(key), referenceNow, settings.weekStartsOn))
            }
            onShowMonth={calendar.showFrom}
          />
          <BentoBox span={2} className="p-4">
            <WeekCalendar
              items={calendar.username === friend.username ? calendar.items : []}
              referenceNow={referenceNow}
              weekStartsOn={settings.weekStartsOn}
              weekOffset={calendar.weekOffset}
              onWeekOffsetChange={calendar.setWeekOffset}
              minWeekOffset={calendar.minWeekOffset}
              selectedKey={calendar.selectedKey}
              onSelectedKeyChange={calendar.setSelectedKey}
            >
              {(day, week) =>
                day.items.length > 0 ? (
                  <div className="space-y-2">
                    {day.items.map((w) => (
                      <FriendDayCard key={w.id} w={w} onOpen={() => setWorkout(w)} />
                    ))}
                  </div>
                ) : (
                  // As tall as a workout card: the month grid below does not jump from week to week.
                  <p className="flex min-h-[62px] items-center justify-center text-center text-[12px] text-zinc-500">
                    {calendar.weekPending(week[0].date)
                      ? t('Chargement…', 'Loading…')
                      : week.every((d) => d.items.length === 0)
                        ? t('Aucune séance cette semaine', 'No workouts this week')
                        : t('Pas de séance ce jour-là', 'No workout that day')}
                  </p>
                )
              }
            </WeekCalendar>
          </BentoBox>
          <p className="px-1 text-center text-[11px] text-zinc-600">
            {t('Glisse pour changer de semaine', 'Swipe to change the week')}
          </p>
          {calendar.failed && (
            <p role="alert" className="px-1 text-center text-[12px] text-amber-300">
              {t('Connexion perdue, réessaie.', 'Connection lost, try again.')}
            </p>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-4">
      <PageHeader
        title={t('Amis', 'Friends')}
        onBack={onBack}
        actions={
          canUse && (
            <IconButton
              icon={RefreshCw}
              label={t('Actualiser', 'Refresh')}
              onClick={() => void load()}
              disabled={loading}
              iconClassName={cn('h-4 w-4', loading && 'animate-spin')}
            />
          )
        }
      />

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
          <Button
            size="md"
            fullWidth
            onClick={() => setAuthOpen(true)}
          >
            {t('Se connecter', 'Sign in')}
          </Button>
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
          <Button
            size="md"
            className="px-5"
            onClick={() => void load()}
          >
            {t('Réessayer', 'Retry')}
          </Button>
        </BentoBox>
      ) : (
        <>
          {friends.length > 0 && (
            <section className="space-y-2">
              <SectionTitle variant="overline">
                {t('Mes amis', 'My friends')}
              </SectionTitle>
              <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
                {friends.map((f) => (
                  <button
                    key={f.username}
                    type="button"
                    onClick={() => {
                      setFriendId(f.username)
                      calendar.open(f.username, feed, f.last_workout_at)
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-white/[0.04]"
                    data-testid="friend-row"
                  >
                    <Avatar person={f} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-white">{nameOf(f)}</p>
                      <p className="text-xs text-zinc-500">
                        {f.workouts_last_30d} {t('séances / 30 j', 'workouts / 30 d')}
                        {f.last_workout_at && (
                          <> · {formatAgo(new Date(f.last_workout_at).getTime(), now, lang)}</>
                        )}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-600" />
                  </button>
                ))}
              </BentoBox>
            </section>
          )}

          <section className="space-y-2">
            <SectionTitle variant="overline">
              {t('Séances récentes', 'Recent workouts')}
            </SectionTitle>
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
                  <Button
                    variant="outline"
                    size="md"
                    fullWidth
                    onClick={() => void loadMore()}
                    disabled={loadingMore}
                  >
                    {loadingMore ? t('Chargement…', 'Loading…') : t('Voir plus', 'Show more')}
                  </Button>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
