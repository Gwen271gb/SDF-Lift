import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronRight, Clock, Dumbbell, RefreshCw, UserRoundPlus, UsersRound, WifiOff } from 'lucide-react'
import { AuthDrawer } from '@/features/auth/AuthDrawer'
import { WeekCalendar } from '@/components/workout/WeekCalendar'
import { getExerciseById } from '@/data/exerciseCatalog'
import { apiFeed, apiFriends, type FeedWorkout, type FriendOut } from '@/lib/api.account'
import { useUserAvatar } from '@/lib/avatar'
import { useI18n } from '@/lib/i18n'
import { formatDurationMinutes } from '@/lib/statsEngine'
import { formatAgo } from '@/lib/sync'
import { dayKey, dayOf, useFriendCalendar, weekOffsetOf, weekStartAt } from '@/lib/weekNavigation'
import { cn, formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import { MonthlyDotCalendarCard } from '@/features/home/MonthlyDotCalendarCard'
import type { LoggedWorkout } from '@/types/workout'
import { Badge } from '@/components/ui/Badge'
import { BentoBox } from '@/components/ui/BentoBox'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { IconButton } from '@/components/ui/IconButton'
import { ListItem } from '@/components/ui/ListItem'
import { PageHeader } from '@/components/ui/PageHeader'
import { PersonAvatar } from '@/components/ui/PersonAvatar'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { StatGrid } from '@/components/ui/StatGrid'
import { SetRow } from '@/components/workout/SetRow'
import { WorkoutAvatar } from '@/components/workout/WorkoutAvatar'

const PAGE = 20
/** Exercises shown on a feed card before "+N more". */
const PREVIEW = 3

interface FriendsViewProps {
  onBack: () => void
}

type FeedSet = FeedWorkout['exercises'][number]['sets'][number]

function nameOf(p: { display_name: string | null; username: string }): string {
  return p.display_name?.trim() || p.username
}

/** A friend's avatar: their profile picture when they have one, else their initial. */
function FriendAvatar({
  person,
  size,
  className,
}: {
  person: { username: string; display_name: string | null; avatar_version?: number | null }
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const image = useUserAvatar(person.username, person.avatar_version)
  return <PersonAvatar id={person.username} name={nameOf(person)} image={image} size={size} className={className} />
}

function bestSet(sets: FeedSet[]) {
  let best: FeedSet | null = null
  for (const s of sets) {
    if (!best || s.weightKg > best.weightKg || (s.weightKg === best.weightKg && s.reps > best.reps))
      best = s
  }
  return best
}

function exerciseName(id: string) {
  return getExerciseById(id)?.name ?? id
}


function totalsOf(w: FeedWorkout) {
  let sets = 0
  let reps = 0
  let liftedKg = 0
  let heaviestKg = 0
  for (const ex of w.exercises) {
    for (const s of ex.sets) {
      sets += 1
      reps += s.reps
      liftedKg += s.weightKg * s.reps
      heaviestKg = Math.max(heaviestKg, s.weightKg)
    }
  }
  return { sets, reps, liftedKg, heaviestKg }
}

function useDateLabel() {
  const { lang } = useI18n()
  return (iso: string, long = false) => {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return ''
    const label = date.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
      weekday: long ? 'long' : 'short',
      day: 'numeric',
      month: long ? 'long' : 'short',
    })
    return label.charAt(0).toUpperCase() + label.slice(1)
  }
}

/** Unit after a value in a stat tile. */
function Unit({ children }: { children: ReactNode }) {
  return <span className="text-label-medium text-on-surface-variant">{children}</span>
}

/** A friend's workout in the feed: workout avatar, title, best set of the first exercises. */
function FeedCard({ w, showName, onOpen }: { w: FeedWorkout; showName: boolean; onOpen: () => void }) {
  const { t } = useI18n()
  const dateLabel = useDateLabel()
  const preview = w.exercises.slice(0, PREVIEW)
  return (
    <BentoBox span={2} onClick={onOpen} className="state-layer space-y-3 rounded-m3-extra-large p-4">
      <div className="flex items-start gap-3.5" data-testid="feed-card">
        <WorkoutAvatar shapeKey={w.title} name={w.title} colorId={w.colorId} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-label-large text-on-surface-variant">
            {showName ? `${nameOf(w)} · ` : ''}
            {dateLabel(w.startedAt)}
          </p>
          <h3 className="line-clamp-2 text-title-large-emphasized leading-tight text-on-surface">{w.title}</h3>
        </div>
        <Badge icon={Clock}>{formatDurationMinutes(w.durationMinutes)}</Badge>
      </div>
      {preview.length > 0 && (
        <div className="m3-list m3-list-high">
          {preview.map((ex, i) => {
            const best = bestSet(ex.sets)
            return (
              <div key={`${ex.exerciseId}-${i}`} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2">
                <span className="truncate text-body-medium text-on-surface">{exerciseName(ex.exerciseId)}</span>
                {best && (
                  <span className="shrink-0 text-title-small-emphasized tabular-nums text-on-surface">
                    {formatFrenchNumber(best.weightKg)} kg × {best.reps}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}
      {w.exercises.length > PREVIEW && (
        <p className="px-1 text-label-large text-primary">
          +{w.exercises.length - PREVIEW} {t('autres exercices', 'more exercises')}
        </p>
      )}
    </BentoBox>
  )
}

/** A workout of the selected day in a friend's calendar, like the home week card. */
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

function FriendDayCard({ w, onOpen }: { w: FeedWorkout; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-testid="friend-day-workout"
      className="state-layer flex w-full items-center gap-3 rounded-[28px] bg-surface-container-high py-3 pr-3 pl-3 text-left"
    >
      <WorkoutAvatar shapeKey={w.title} name={w.title} colorId={w.colorId} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-title-medium-emphasized text-on-surface">{w.title}</span>
        <span className="block truncate text-body-medium text-on-surface-variant">
          {w.exercises.map((ex) => exerciseName(ex.exerciseId)).join(', ')}
        </span>
      </span>
      <Badge icon={Clock}>{formatDurationMinutes(w.durationMinutes)}</Badge>
      <ChevronRight className="h-5 w-5 shrink-0 text-on-surface-variant" />
    </button>
  )
}

/** Full detail of a friend's workout: key figures, then every exercise with its sets. */
function FriendWorkoutView({ w, onBack }: { w: FeedWorkout; onBack: () => void }) {
  const { t } = useI18n()
  const dateLabel = useDateLabel()
  const totals = totalsOf(w)
  return (
    <div className="space-y-4 pb-4">
      <PageHeader title={w.title} size="sm" onBack={onBack} />

      <BentoBox span={2} className="space-y-4 rounded-m3-extra-large p-4">
        <div className="flex items-center gap-4">
          <WorkoutAvatar shapeKey={w.title} name={w.title} colorId={w.colorId} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <FriendAvatar person={w} size="sm" className="h-7 w-7 text-label-large-emphasized" />
              <span className="truncate text-title-medium text-on-surface">{nameOf(w)}</span>
            </div>
            <p className="mt-1 text-body-medium text-on-surface-variant">{dateLabel(w.startedAt, true)}</p>
          </div>
        </div>
        <StatGrid
          columns={3}
          items={[
            { key: 'duration', label: t('Durée', 'Duration'), value: formatDurationMinutes(w.durationMinutes) },
            { key: 'sets', label: t('Séries', 'Sets'), value: totals.sets },
            { key: 'reps', label: 'Reps', value: totals.reps },
            {
              key: 'volume',
              label: 'Volume',
              value:
                totals.liftedKg >= 1000 ? (
                  <>{formatFrenchNumber(Math.round(totals.liftedKg / 100) / 10)} <Unit>t</Unit></>
                ) : (
                  <>{formatFrenchNumber(Math.round(totals.liftedKg))} <Unit>kg</Unit></>
                ),
            },
            { key: 'heaviest', label: t('Plus lourd', 'Heaviest'), value: <>{formatFrenchNumber(totals.heaviestKg)} <Unit>kg</Unit></> },
            { key: 'exercises', label: t('Exercices', 'Exercises'), value: w.exercises.length },
          ]}
        />
      </BentoBox>

      <section className="space-y-3">
        <SectionHeader title={t('Détail des séries', 'Set details')} />
        {w.exercises.map((ex, i) => (
          <BentoBox key={`${ex.exerciseId}-${i}`} span={2} className="space-y-3 rounded-m3-extra-large p-2 pt-4">
            <p className="px-2 text-title-medium-emphasized text-on-surface">{exerciseName(ex.exerciseId)}</p>
            <div className="m3-list m3-list-high">
              {ex.sets.map((s, idx) => (
                <SetRow key={idx} index={idx + 1} weightKg={s.weightKg} reps={s.reps} setType={s.type} />
              ))}
            </div>
          </BentoBox>
        ))}
      </section>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="space-y-3" aria-busy="true" data-testid="friends-skeleton">
      <div className="m3-list">
        {[0, 1].map((i) => (
          <div key={i} className="h-16 animate-pulse" />
        ))}
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="h-40 animate-pulse rounded-m3-extra-large bg-surface-container" />
      ))}
    </div>
  )
}

export function FriendsView({ onBack }: FriendsViewProps) {
  const { t, lang } = useI18n()
  const { authUsername, dataMode, referenceNow, settings } = useAppData()
  const weekStartsOn = settings.weekStartsOn
  const [authOpen, setAuthOpen] = useState(false)
  const canUse = authUsername !== null && dataMode === 'real'

  const [friends, setFriends] = useState<FriendOut[]>([])
  const [feed, setFeed] = useState<FeedWorkout[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [loaded, setLoaded] = useState(false)
  /** Sub-pages: a friend's page, and a workout's detail (opened from the feed or a friend's page). */
  const [friendId, setFriendId] = useState<string | null>(null)
  const [workout, setWorkout] = useState<FeedWorkout | null>(null)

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


  /** A friend's calendar: kept while a workout detail is open (back returns to the same week). */
  const calendar = useFriendCalendar<FeedWorkout>({ fetchPage: apiFeed, referenceNow, weekStartsOn })
  const friendLogs = useMemo(() => calendar.items.map(toLogged), [calendar.items])
  const openFriend = (f: FriendOut) => {
    setFriendId(f.username)
    calendar.open(f.username, feed, f.last_workout_at)
  }

  const friend = friends.find((f) => f.username === friendId) ?? null


  if (workout) return <FriendWorkoutView w={workout} onBack={() => setWorkout(null)} />

  const now = Date.now()
  const lastLabel = (f: FriendOut) =>
    f.last_workout_at ? formatAgo(new Date(f.last_workout_at).getTime(), now, lang) : null

  const refresh = canUse && (
    <IconButton
      icon={RefreshCw}
      variant="tonal"
      label={t('Actualiser', 'Refresh')}
      onClick={() => {
        void load()
        if (friend) calendar.reload()
      }}
      disabled={loading || (Boolean(friend) && calendar.loading)}
      iconClassName={cn((loading || (Boolean(friend) && calendar.loading)) && 'animate-spin')}
    />
  )

  const feedSection = (
    <section className="space-y-3">
      <SectionHeader title={t('Séances récentes', 'Recent workouts')} />
      {feed.length === 0 ? (
        <EmptyState
          compact
          icon={Dumbbell}
          title={t('Aucune séance partagée', 'No shared workouts')}
          description={t('Les séances de tes amis apparaîtront ici.', 'Your friends’ workouts will show up here.')}
        />
      ) : (
        feed.map((w) => <FeedCard key={`${w.username}:${w.id}`} w={w} showName onOpen={() => setWorkout(w)} />)
      )}
      {failed && loaded && (
        <p role="alert" className="px-4 text-center text-body-medium text-error">
          {t('Connexion perdue, réessaie.', 'Connection lost, try again.')}
        </p>
      )}
      {hasMore && (
        <Button variant="tonal" fullWidth onClick={() => void loadMore()} disabled={loadingMore}>
          {loadingMore ? t('Chargement…', 'Loading…') : t('Voir plus', 'Show more')}
        </Button>
      )}
    </section>
  )

  // A friend's page: big avatar, key figures, their workouts in a week calendar.
  if (friend) {
    const last = lastLabel(friend)
    return (
      <div className="space-y-4 pb-4">
        <PageHeader title={nameOf(friend)} onBack={() => setFriendId(null)} actions={refresh} />
        <BentoBox span={2} className="space-y-4 rounded-m3-extra-large p-4">
          <div className="flex items-center gap-4">
            <FriendAvatar person={friend} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-headline-small-emphasized text-on-surface">{nameOf(friend)}</p>
              <p className="truncate text-body-medium text-on-surface-variant">@{friend.username}</p>
            </div>
          </div>
          <StatGrid
            columns={2}
            items={[
              { key: 'month', label: t('Séances sur 30 jours', 'Workouts in 30 days'), value: friend.workouts_last_30d },
              { key: 'last', label: t('Dernière séance', 'Last workout'), value: last ?? '—' },
            ]}
          />
        </BentoBox>

        <section className="space-y-3">
          <SectionHeader
            title={t('Ses séances', 'Their workouts')}
            subtitle={t('Glisse pour changer de semaine', 'Swipe to change the week')}
          />
          {/* Months at a glance; tapping a week shows it in the week calendar below. Above
              it, the month grid does not move when that week changes height. */}
          <MonthlyDotCalendarCard
            workouts={calendar.username === friend.username ? friendLogs : []}
            showGoal={false}
            selectedWeekKey={dayKey(weekStartAt(calendar.weekOffset, referenceNow, weekStartsOn))}
            onSelectWeek={(key) => calendar.setWeekOffset(weekOffsetOf(dayOf(key), referenceNow, weekStartsOn))}
            onShowMonth={calendar.showFrom}
          />
          <div className="rounded-[32px] bg-surface-container p-4">
            <WeekCalendar
              items={calendar.username === friend.username ? calendar.items : []}
              referenceNow={referenceNow}
              weekStartsOn={weekStartsOn}
              weekOffset={calendar.weekOffset}
              onWeekOffsetChange={calendar.setWeekOffset}
              minWeekOffset={calendar.minWeekOffset}
              selectedKey={calendar.selectedKey}
              onSelectedKeyChange={calendar.setSelectedKey}
            >
              {(day, week) => {
                if (day.items.length > 0) {
                  return (
                    <div className="space-y-2">
                      {day.items.map((w) => (
                        <FriendDayCard key={w.id} w={w} onOpen={() => setWorkout(w)} />
                      ))}
                    </div>
                  )
                }
                const weekEmpty = week.every((d) => d.items.length === 0)
                return (
                  // As tall as a workout card: the month grid below does not jump from week to week.
                  <p className="flex min-h-[72px] items-center justify-center px-1 text-center text-body-medium text-on-surface-variant">
                    {calendar.weekPending(week[0].date)
                      ? t('Chargement…', 'Loading…')
                      : weekEmpty
                        ? t('Aucune séance cette semaine', 'No workouts this week')
                        : t('Pas de séance ce jour-là', 'No workout that day')}
                  </p>
                )
              }}
            </WeekCalendar>
          </div>
          {calendar.failed && (
            <p role="alert" className="px-4 text-center text-body-medium text-error">
              {t('Connexion perdue, réessaie.', 'Connection lost, try again.')}
            </p>
          )}
        </section>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-4">
      <PageHeader title={t('Amis', 'Friends')} onBack={onBack} actions={refresh} />

      {!canUse ? (
        <>
          <EmptyState
            icon={UsersRound}
            title={t('Un compte est nécessaire', 'An account is required')}
            description={
              dataMode === 'demo'
                ? t(
                    'Les amis ne sont pas disponibles en mode démo. Connecte-toi avec ton compte pour voir les séances de tes amis.',
                    'Friends are not available in demo mode. Sign in to see your friends’ workouts.',
                  )
                : t(
                    'Connecte-toi pour voir les séances de tes amis et partager les tiennes.',
                    'Sign in to see your friends’ workouts and share yours.',
                  )
            }
            actions={
              <Button size="md" onClick={() => setAuthOpen(true)}>
                {t('Se connecter', 'Sign in')}
              </Button>
            }
          />
          <AuthDrawer open={authOpen} onOpenChange={setAuthOpen} replacesDemo={dataMode === 'demo'} />
        </>
      ) : loading && !loaded ? (
        <Skeleton />
      ) : failed && !loaded ? (
        <EmptyState
          icon={WifiOff}
          shape="clover4"
          title={t('Hors ligne ?', 'Offline?')}
          description={t('Impossible de charger tes amis.', 'Could not load your friends.')}
          actions={
            <Button variant="tonal" icon={RefreshCw} onClick={() => void load()}>
              {t('Réessayer', 'Retry')}
            </Button>
          }
        />
      ) : (
        <>
          <section className="space-y-3">
            <SectionHeader
              title={t('Mes amis', 'My friends')}
              subtitle={
                friends.length > 0
                  ? `${friends.length} ${friends.length > 1 ? t('personnes', 'people') : t('personne', 'person')}`
                  : undefined
              }
            />
            {friends.length === 0 ? (
              <EmptyState
                compact
                icon={UserRoundPlus}
                title={t('Personne pour l’instant', 'Nobody yet')}
                description={t(
                  'Les membres du serveur qui partagent leurs séances apparaissent ici.',
                  'Server members who share their workouts show up here.',
                )}
              />
            ) : (
              <div className="m3-list">
                {friends.map((f) => {
                  const last = lastLabel(f)
                  return (
                    <div key={f.username} data-testid="friend-row">
                      <ListItem
                        leading={<FriendAvatar person={f} />}
                        headline={<span className="block truncate text-title-medium">{nameOf(f)}</span>}
                        supporting={
                          <span className="block truncate">
                            {f.workouts_last_30d}{' '}
                            {f.workouts_last_30d > 1
                              ? t('séances en 30 j', 'workouts in 30 d')
                              : t('séance en 30 j', 'workout in 30 d')}
                            {last && <> · {last}</>}
                          </span>
                        }
                        trailing={<ChevronRight className="h-5 w-5 text-on-surface-variant" />}
                        onClick={() => openFriend(f)}
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </section>
          {feedSection}
        </>
      )}
    </div>
  )
}
