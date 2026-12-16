import { useMemo, useState } from 'react'
import {
  Check,
  Dumbbell,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { SortableList } from '@/components/ui/SortableList'
import { MonthlyDotCalendarCard } from '@/features/home/MonthlyDotCalendarCard'
import { OverviewCard } from '@/features/home/OverviewCard'
import { WeekStrip } from '@/features/home/WeekStrip'
import { MuscleHeatmapCard } from '@/features/stats/MuscleHeatmapCard'
import { DEFAULT_HOME_WIDGETS, useAppData } from '@/store/AppDataContext'
import { useMyAvatar } from '@/lib/avatar'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { HomeWidgetConfig, LoggedWorkout } from '@/types/workout'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

interface HomeViewProps {
  onOpenLogbook: () => void
  onSelectLoggedWorkout: (workout: LoggedWorkout) => void
  onTrainAgain?: (workout: LoggedWorkout) => void
  onStartWorkout?: () => void
}

function LogbookIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="2.5"
        width="12"
        height="1.8"
        rx="0.9"
        fill="currentColor"
        opacity="0.55"
      />
      <rect x="2.5" y="6.2" width="15" height="7.6" rx="2" fill="currentColor" />
      <rect
        x="4"
        y="15.7"
        width="12"
        height="1.8"
        rx="0.9"
        fill="currentColor"
        opacity="0.55"
      />
    </svg>
  )
}

export function HomeView({
  onOpenLogbook,
  onSelectLoggedWorkout,
  onTrainAgain,
  onStartWorkout,
}: HomeViewProps) {
  const { settings, updateSettings, logs } = useAppData()
  const { t, isEn } = useI18n()
  const displayName = settings.displayName?.trim() ?? ''
  const myAvatar = useMyAvatar()
  const isEmptyAccount = logs.length === 0
  const [customizeOpen, setCustomizeOpen] = useState(false)

  const getWidgetLabel = (w: HomeWidgetConfig) => {
    if (!isEn) return w.label
    switch (w.id) {
      case 'week-strip':
        return 'Weekly calendar'
      case 'monthly-dots':
        return 'Monthly dot calendar'
      case 'overview':
        return 'Performance overview'
      case 'muscle-heatmap':
        return 'Worked muscles'
      default:
        return w.label
    }
  }

  const orderedWidgets = useMemo(() => {
    const existing = settings.homeWidgets ?? DEFAULT_HOME_WIDGETS
    const missing = DEFAULT_HOME_WIDGETS.filter(
      (dw) => !existing.some((w) => w.id === dw.id),
    )
    return [...existing, ...missing]
  }, [settings.homeWidgets])

  const saveWidgets = (next: HomeWidgetConfig[]) => {
    updateSettings({ homeWidgets: next })
  }

  const toggleWidget = (id: HomeWidgetConfig['id']) => {
    saveWidgets(
      orderedWidgets.map((w) =>
        w.id === id ? { ...w, visible: !w.visible } : w,
      ),
    )
  }

  const handleReorder = (orderedIds: string[]) => {
    const map = new Map(orderedWidgets.map((w) => [w.id, w]))
    const next = orderedIds
      .map((id) => map.get(id as HomeWidgetConfig['id']))
      .filter((w): w is HomeWidgetConfig => Boolean(w))
    saveWidgets(next)
  }

  // A calendar (week strip or monthly dots) sits in the top panel while it is
  // the first shown widget; further down the order, it is a card at its place.
  const visibleWidgets = orderedWidgets.filter((w) => w.visible)
  const firstWidget = visibleWidgets[0]
  const topPanelWidget =
    firstWidget?.id === 'week-strip' || firstWidget?.id === 'monthly-dots' ? firstWidget : null
  const bodyWidgets = topPanelWidget ? visibleWidgets.slice(1) : visibleWidgets

  const renderWidget = (w: HomeWidgetConfig, variant: 'card' | 'embedded' = 'card') => {
    if (!w.visible) return null
    switch (w.id) {
      case 'week-strip':
        return (
          <WeekStrip
            key={w.id}
            variant={variant}
            onSelectLoggedWorkout={onSelectLoggedWorkout}
            onTrainAgain={onTrainAgain}
          />
        )
      case 'monthly-dots':
        return (
          <MonthlyDotCalendarCard
            key={w.id}
            variant={variant}
            onSelectWorkout={onSelectLoggedWorkout}
            onOpenLogbook={onOpenLogbook}
          />
        )
      case 'overview':
        return <OverviewCard key={w.id} />
      case 'muscle-heatmap':
        return <MuscleHeatmapCard key={w.id} initialScope="week" />
      default:
        return null
    }
  }

  return (
    <div className="space-y-4">
      {/* Panneau supérieur edge-to-edge fusionné avec le haut d'écran (StrengthLog × Bento doux) */}
      <section
        data-home-hero="true"
        className="home-top-surface -mx-4 space-y-3.5 rounded-b-[28px] px-4 pt-safe-hero pb-3"
      >
        <header className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5">
            {myAvatar ? (
              <img
                src={myAvatar}
                alt=""
                draggable={false}
                className="h-9 w-9 shrink-0 rounded-full border border-white/10 object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-xs font-bold text-white">
                {displayName ? displayName.charAt(0).toUpperCase() : 'SL'}
              </div>
            )}

            <h1 className="truncate text-[19px] font-bold tracking-tight text-white">
              {displayName
                ? t(`Salut ${displayName}`, `Hi ${displayName}`)
                : logs.length === 0
                  ? t('Bienvenue', 'Welcome')
                  : t('Bon retour', 'Welcome back')}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <IconButton
              variant="surface"
              size="md"
              icon={SlidersHorizontal}
              className="text-zinc-300 hover:text-white"
              label={t("Personnaliser l'accueil", 'Customize home')}
              onClick={() => setCustomizeOpen(true)}
            />
            <button
              type="button"
              onClick={onOpenLogbook}
              aria-label={t("Ouvrir le journal d'entraînement", 'Open training log')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-white transition-transform active:scale-95"
            >
              <LogbookIcon />
            </button>
          </div>
        </header>

        {topPanelWidget && renderWidget(topPanelWidget, 'embedded')}

        <div
          aria-hidden="true"
          className="mx-auto h-1 w-9 rounded-full bg-white/15"
        />
      </section>

      {isEmptyAccount && (
        <section className="rounded-[24px] border border-white/[0.08] bg-[#141416] p-5">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.06]">
            <Dumbbell className="h-5 w-5 text-white" />
          </div>
          <h2 className="text-[17px] font-bold text-white">
            {t('Prêt pour ta première séance ?', 'Ready for your first workout?')}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">
            {t(
              'Lance une séance libre, suis un programme ou crée ton propre modèle. Tes stats, records et calendrier se rempliront au fil des séances.',
              'Start a free workout, follow a program or build your own template. Your stats, PRs and calendar will fill up as you train.',
            )}
          </p>
          {onStartWorkout && (
            <Button
              size="md"
              fullWidth
              className="mt-4"
              onClick={onStartWorkout}
            >
              <Plus className="h-4 w-4" strokeWidth={2.6} />
              {t('Lancer une séance', 'Start a workout')}
            </Button>
          )}
        </section>
      )}

      {bodyWidgets.map((w) => renderWidget(w))}

      {orderedWidgets.every((w) => !w.visible) && (
        <div className="rounded-[24px] border border-dashed border-white/[0.12] bg-[#101012] px-4 py-8 text-center">
          <p className="text-sm font-medium text-zinc-300">
            {t('Tous les widgets sont masqués.', 'All widgets are hidden.')}
          </p>
          <Button
            size="xs"
            className="mt-3 px-4"
            onClick={() => saveWidgets(DEFAULT_HOME_WIDGETS)}
          >
            {t("Réinitialiser l'accueil", 'Reset home')}
          </Button>
        </div>
      )}

      <Sheet
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        maxHeight="min(85dvh,calc(100% - 3.25rem))"
        elevated
      >
        <SheetHeader
          title={t("Widgets de l'accueil", 'Home widgets')}
          description={t(
            'Glisse les poignées pour réordonner ou masque un bloc',
            'Drag handles to reorder or toggle visibility',
          )}
          showDescription
        />

        <SortableList
          items={orderedWidgets}
          onReorder={handleReorder}
          className="space-y-2"
          renderItem={(w, _idx, dragHandle, isDragging) => (
            <div
              className={cn(
                'flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-black/45 px-3 py-2.5',
                isDragging && 'ring-1 ring-white/30',
              )}
            >
              <div className="flex items-center gap-2.5">
                {dragHandle}
                <span
                  className={cn(
                    'text-[13px] font-medium',
                    w.visible ? 'text-white' : 'text-zinc-500 line-through',
                  )}
                >
                  {getWidgetLabel(w)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleWidget(w.id)}
                aria-label={
                  w.visible ? t('Masquer', 'Hide') : t('Afficher', 'Show')
                }
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-xl transition-colors',
                  w.visible
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-white/[0.05] text-zinc-500',
                )}
              >
                {w.visible ? (
                  <Eye className="h-4 w-4" />
                ) : (
                  <EyeOff className="h-4 w-4" />
                )}
              </button>
            </div>
          )}
        />

        <div className="mt-4 flex gap-2">
          <Button
            variant="tonal"
            size="sm"
            className="flex-1 gap-1.5 font-semibold"
            onClick={() => saveWidgets(DEFAULT_HOME_WIDGETS)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('Ordre par défaut', 'Default order')}
          </Button>
          <Button
            size="sm"
            className="flex-1 gap-1.5"
            onClick={() => setCustomizeOpen(false)}
          >
            <Check className="h-3.5 w-3.5" />
            {t('Valider', 'Done')}
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
