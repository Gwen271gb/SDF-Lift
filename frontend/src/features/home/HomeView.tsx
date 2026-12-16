import { useMemo, useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  CalendarRange,
  Check,
  ChartSpline,
  LayoutGrid,
  PersonStanding,
  RotateCcw,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react'
import { SortableList } from '@/components/ui/SortableList'
import { MonthlyDotCalendarCard } from '@/features/home/MonthlyDotCalendarCard'
import { OverviewCard } from '@/features/home/OverviewCard'
import { WeekStrip } from '@/features/home/WeekStrip'
import { HomeHero } from '@/features/home/HomeHero'
import { MaterialShape, shapeMask } from '@/components/ui/MaterialShape'
import { useMyAvatar } from '@/lib/avatar'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { MuscleHeatmapCard } from '@/features/stats/MuscleHeatmapCard'
import { DEFAULT_HOME_WIDGETS, useAppData } from '@/store/AppDataContext'
import { useI18n } from '@/lib/i18n'
import type { HomeWidgetConfig, LoggedWorkout } from '@/types/workout'
import { Sheet, SheetActions, SheetHeader } from '@/components/ui/Sheet'
import { SortableRow } from '@/components/ui/SortableRow'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import type { MaterialShapeName } from '@/components/ui/MaterialShape'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'

interface HomeViewProps {
  onOpenLogbook: () => void
  onSelectLoggedWorkout: (workout: LoggedWorkout) => void
  onTrainAgain?: (workout: LoggedWorkout) => void
  onStartWorkout?: () => void
}

/** Icon and Expressive shape of each home widget in the customize sheet. */
const WIDGET_VISUALS: Record<string, { icon: LucideIcon; shape: MaterialShapeName }> = {
  'week-strip': { icon: CalendarDays, shape: 'cookie4' },
  'monthly-dots': { icon: CalendarRange, shape: 'clamShell' },
  overview: { icon: ChartSpline, shape: 'sunny' },
  'muscle-heatmap': { icon: PersonStanding, shape: 'cookie7' },
  default: { icon: LayoutGrid, shape: 'pentagon' },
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
  const { referenceNow } = useAppData()
  const rawDate = referenceNow.toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const todayLabel = rawDate.charAt(0).toUpperCase() + rawDate.slice(1)
  const greeting = displayName
    ? t('Salut', 'Hi')
    : isEmptyAccount
      ? t('Bienvenue', 'Welcome')
      : t('Bon retour', 'Welcome back')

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

  const renderWidget = (w: HomeWidgetConfig) => {
    if (!w.visible) return null
    switch (w.id) {
      case 'week-strip':
        return (
          <section key={w.id} className="space-y-3 pt-2">
            <SectionHeader
              title={t('Ta semaine', 'Your week')}
              subtitle={t('Touche un jour pour voir la séance', 'Tap a day to see the workout')}
            />
            <div className="rounded-[32px] bg-surface-container p-4">
              <WeekStrip
                variant="embedded"
                onSelectLoggedWorkout={onSelectLoggedWorkout}
                onTrainAgain={onTrainAgain}
              />
            </div>
          </section>
        )
      case 'monthly-dots':
        return (
          <MonthlyDotCalendarCard
            key={w.id}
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
    <div className="space-y-5">
      {/* M3 Expressive header: date overline + display greeting + shaped avatar */}
      <header data-home-hero="true" className="pt-safe-hero">
        <div className="flex items-start justify-between gap-3 pt-2">
          <div className="min-w-0">
            <p className="text-label-large-emphasized text-primary">{todayLabel}</p>
            <h1 className="mt-1 text-display-medium-emphasized leading-[1.02] text-on-surface">
              {greeting}
              {displayName && (
                <>
                  {' '}
                  <br />
                  <span className="text-primary">{displayName}</span>
                </>
              )}
            </h1>
          </div>
          {myAvatar ? (
            <img
              src={myAvatar}
              alt=""
              draggable={false}
              style={shapeMask('cookie9')}
              className="mt-1 h-14 w-14 shrink-0 object-cover"
            />
          ) : (
            <MaterialShape
              shape="cookie9"
              fill="fill-tertiary-container"
              className="mt-1 h-14 w-14 text-title-large-emphasized text-on-tertiary-container"
            >
              {displayName ? displayName.charAt(0).toUpperCase() : 'SL'}
            </MaterialShape>
          )}
        </div>
        <div className="mt-4 flex items-center gap-2">
          <Button
            variant="tonal"
            size="sm"
            icon={BookOpen}
            onClick={onOpenLogbook}
            aria-label={t("Ouvrir le journal d'entraînement", 'Open training log')}
          >
            {t('Journal', 'Log')}
          </Button>
          <IconButton
            icon={SlidersHorizontal}
            variant="tonal"
            square
            label={t("Personnaliser l'accueil", 'Customize home')}
            onClick={() => setCustomizeOpen(true)}
          />
        </div>
      </header>

      <HomeHero
        onStartWorkout={onStartWorkout}
        onTrainAgain={onTrainAgain}
        onSelectLoggedWorkout={onSelectLoggedWorkout}
      />

      {orderedWidgets.map(renderWidget)}

      {orderedWidgets.every((w) => !w.visible) && (
        <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low px-4 py-8 text-center">
          <p className="text-body-medium font-medium text-on-surface-variant">
            {t('Tous les widgets sont masqués.', 'All widgets are hidden.')}
          </p>
          <Button
            size="xs"
            className="mt-3"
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
          segmented
          items={orderedWidgets}
          onReorder={handleReorder}
          renderItem={(w, _idx, dragHandle) => {
            const { icon, shape } = WIDGET_VISUALS[w.id] ?? WIDGET_VISUALS.default
            return (
              <SortableRow
                icon={icon}
                shape={shape}
                label={getWidgetLabel(w)}
                description={w.visible ? t('Affiché', 'Shown') : t('Masqué', 'Hidden')}
                muted={!w.visible}
                dragHandle={dragHandle}
                trailing={
                  <ToggleSwitch
                    checked={w.visible}
                    onChange={() => toggleWidget(w.id)}
                    ariaLabel={`${w.visible ? t('Masquer', 'Hide') : t('Afficher', 'Show')} ${getWidgetLabel(w)}`}
                  />
                }
              />
            )
          }}
        />

        <SheetActions>
          <Button
            variant="tonal"
            size="md"
            icon={RotateCcw}
            onClick={() => saveWidgets(DEFAULT_HOME_WIDGETS)}
          >
            {t('Par défaut', 'Default')}
          </Button>
          <Button size="md" icon={Check} onClick={() => setCustomizeOpen(false)}>
            {t('Valider', 'Done')}
          </Button>
        </SheetActions>
      </Sheet>
    </div>
  )
}
