import { useState } from 'react'
import {
  ArrowLeft,
  BarChart2,
  History,
  Link2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
  Unlink,
} from 'lucide-react'
import { ActionItem } from '@/components/ui/ActionSheet'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { NumberInput } from '@/components/ui/NumberInput'
import { SettingRow, SwitchRow } from '@/components/ui/SettingRow'
import { Sheet, SheetActions, SheetHeader } from '@/components/ui/Sheet'
import { StatGrid } from '@/components/ui/StatGrid'
import { RestTimerKeypadDrawer } from '@/components/workout/RestTimerKeypadDrawer'
import { getExerciseById } from '@/data/exerciseCatalog'
import type { ExerciseDetailTab } from '@/features/stats/ExerciseDetailView'
import { useI18n } from '@/lib/i18n'
import { computeQuickExerciseStats } from '@/lib/statsEngine'
import { formatFrenchNumber } from '@/lib/utils'
import { formatRestMMSS } from '@/lib/workoutTools'
import { entryKey } from '@/lib/workoutEntries'
import { useAppData } from '@/store/AppDataContext'
import type { ProgressiveOverloadRule } from '@/types/workout'

export type ExerciseMenuView = 'menu' | 'quick-stats' | 'manage' | 'comment'

export interface ExerciseMenuTarget {
  /** entryKey of the exercise (it can be in the workout twice). */
  entryKey: string
  subView: ExerciseMenuView
}

interface ExerciseMenuSheetProps {
  target: ExerciseMenuTarget | null
  onTargetChange: (target: ExerciseMenuTarget | null) => void
  onInspect: (exerciseId: string, tab: ExerciseDetailTab) => void
  onReplace: (entryKey: string) => void
}

const NUMBER_FIELD =
  'h-10 w-20 rounded-m3-medium bg-surface-container-highest px-3 text-center text-title-medium text-on-surface tabular-nums caret-primary outline-none focus:shadow-[inset_0_0_0_2px_var(--md-sys-color-primary)]'

/** ⋮ menu of an exercise of the running workout, as an M3 Expressive bottom sheet. */
export function ExerciseMenuSheet({ target, onTargetChange, onInspect, onReplace }: ExerciseMenuSheetProps) {
  const { t } = useI18n()
  const {
    activeSession,
    logs,
    settings,
    linkActiveExerciseWithNext,
    unlinkActiveExercise,
    removeActiveExercise,
    updateActiveExerciseNote,
    updateActiveExerciseOverload,
    updateActiveExerciseRest,
  } = useAppData()

  // Keeps the content while the sheet slides out (target is already null then).
  const [shown, setShown] = useState(target)
  if (target && target !== shown) setShown(target)
  const [restEditId, setRestEditId] = useState<string | null>(null)

  const view = target ?? shown
  const entries = activeSession?.entries ?? []
  const at = view ? entries.findIndex((e) => entryKey(e) === view.entryKey) : -1
  const entry = at >= 0 ? entries[at] : null
  const def = entry ? getExerciseById(entry.exerciseId) : undefined

  const close = () => onTargetChange(null)
  const go = (subView: ExerciseMenuView) => view && onTargetChange({ ...view, subView })

  const restEntry = restEditId ? entries.find((e) => entryKey(e) === restEditId) : undefined

  const rule: ProgressiveOverloadRule | null = entry ? (entry.overloadOverride ?? settings.defaultOverload) : null
  const setRule = (patch: Partial<ProgressiveOverloadRule>) => {
    if (entry && rule) updateActiveExerciseOverload(entryKey(entry), { ...rule, ...patch })
  }

  const titles: Record<ExerciseMenuView, string> = {
    menu: def?.name ?? '',
    'quick-stats': t('Quick stats', 'Quick stats'),
    manage: t("Réglages de l'exercice", 'Exercise settings'),
    comment: t('Commentaire', 'Comment'),
  }

  const renderBody = () => {
    if (!view || !entry || !rule) return null
    const id = entry.exerciseId
    const key = entryKey(entry)

    if (view.subView === 'quick-stats') {
      const q = computeQuickExerciseStats(logs, id)
      return (
        <StatGrid
          columns={2}
          items={[
            { key: '1rm', label: t('1RM estimé', 'Estimated 1RM'), value: q.best1RM > 0 ? `${q.best1RM} kg` : '—' },
            {
              key: 'rir',
              label: t('RIR moyen récent', 'Recent avg RIR'),
              value: q.lastAvgRir !== null ? q.lastAvgRir : '—',
            },
            { key: 'last', label: t('Dernière perf', 'Last performance'), value: q.lastTopSetLabel ?? '—' },
            { key: 'vol', label: t('Volume dernier', 'Last volume'), value: `${formatFrenchNumber(q.lastVolumeKg)} kg` },
          ]}
        />
      )
    }

    if (view.subView === 'comment') {
      return (
        <>
          <textarea
            rows={4}
            value={entry.note ?? ''}
            onChange={(e) => updateActiveExerciseNote(key, e.target.value)}
            placeholder={t('Ex : réglage siège cran 4, prise serrée…', 'E.g. seat on notch 4, close grip…')}
            aria-label={t('Commentaire exercice', 'Exercise comment')}
            className="w-full resize-none rounded-m3-large bg-surface-container-highest p-4 text-body-large text-on-surface caret-primary outline-none placeholder:text-on-surface-variant/60 focus:shadow-[inset_0_0_0_2px_var(--md-sys-color-primary)]"
            autoFocus
          />
          <SheetActions>
            <Button size="md" onClick={close}>
              {t('Enregistrer', 'Save')}
            </Button>
          </SheetActions>
        </>
      )
    }

    if (view.subView === 'manage') {
      const rest = entry.restSecondsOverride
      return (
        <div className="m3-list m3-list-high">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                close()
                setRestEditId(key)
              }}
              className="state-layer flex min-h-[72px] min-w-0 flex-1 items-center gap-4 py-2 pl-4 text-left"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container">
                <Timer className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body-large text-on-surface">{t('Repos', 'Rest')}</span>
                <span className="block text-body-medium text-on-surface-variant">
                  {rest
                    ? t('Propre à cet exercice', 'Specific to this exercise')
                    : t('Réglage par défaut', 'Default setting')}
                </span>
              </span>
              <span className="pr-4 text-title-medium text-on-surface tabular-nums">
                {formatRestMMSS(rest ?? settings.defaultRestSeconds)}
              </span>
            </button>
            {rest !== undefined && (
              <span className="pr-2">
                <IconButton
                  icon={RotateCcw}
                  size="sm"
                  variant="standard"
                  label={t('Revenir au repos par défaut', 'Back to the default rest')}
                  onClick={() => updateActiveExerciseRest(key, undefined)}
                />
              </span>
            )}
          </div>
          <SwitchRow
            icon={TrendingUp}
            label={t('Surcharge progressive', 'Progressive overload')}
            description={t('Suggère la charge de la prochaine série', 'Suggests the load of the next set')}
            checked={rule.enabled}
            onChange={(enabled) => setRule({ enabled })}
          />
          {rule.enabled && (
            <>
              <SettingRow label={t('Pas de charge', 'Load step')} description="kg">
                <NumberInput
                  min={0.5}
                  emptyValue={2.5}
                  value={rule.weightStepKg}
                  onValueChange={(v) => setRule({ weightStepKg: v })}
                  aria-label={t('Pas de charge (kg)', 'Load step (kg)')}
                  className={NUMBER_FIELD}
                />
              </SettingRow>
              <SettingRow label={t('Reps cible', 'Target reps')}>
                <NumberInput
                  min={1}
                  integer
                  emptyValue={10}
                  value={rule.targetReps}
                  onValueChange={(v) => setRule({ targetReps: v })}
                  aria-label={t('Reps cible', 'Target reps')}
                  className={NUMBER_FIELD}
                />
              </SettingRow>
            </>
          )}
        </div>
      )
    }

    // Main menu
    const canLink = at < entries.length - 1
    const inGroup = Boolean(entry.supersetId)
    const note = entry.note?.trim()
    return (
      <div className="space-y-4 pb-2">
        <div className="m3-list m3-list-high">
          <ActionItem
            icon={BarChart2}
            label={t('Quick stats', 'Quick stats')}
            description={t('1RM estimé, RIR, dernière perf', 'Estimated 1RM, RIR, last best')}
            onClick={() => go('quick-stats')}
          />
          <ActionItem
            icon={Trophy}
            tone="tertiary"
            label={t('Records', 'Records')}
            onClick={() => {
              close()
              onInspect(id, 'records')
            }}
          />
          <ActionItem
            icon={History}
            label={t('Historique', 'History')}
            onClick={() => {
              close()
              onInspect(id, 'history')
            }}
          />
        </div>

        <div className="m3-list m3-list-high">
          <ActionItem
            icon={SlidersHorizontal}
            tone="primary"
            label={t("Réglages de l'exercice", 'Exercise settings')}
            description={`${t('Repos', 'Rest')} ${formatRestMMSS(entry.restSecondsOverride ?? settings.defaultRestSeconds)} · ${
              rule.enabled
                ? t(`surcharge +${formatFrenchNumber(rule.weightStepKg)} kg`, `overload +${formatFrenchNumber(rule.weightStepKg)} kg`)
                : t('sans surcharge', 'no overload')
            }`}
            onClick={() => go('manage')}
          />
          <ActionItem
            icon={MessageSquare}
            label={t('Commentaire', 'Comment')}
            description={note || t('Ajouter une note', 'Add a note')}
            className="[&_span]:truncate"
            onClick={() => go('comment')}
          />
          <ActionItem
            icon={RefreshCw}
            label={t("Remplacer l'exercice", 'Replace exercise')}
            onClick={() => {
              close()
              onReplace(key)
            }}
          />
          {canLink && (
            <ActionItem
              icon={Link2}
              label={t('Créer un superset', 'Create a superset')}
              description={t("Avec l'exercice suivant", 'With the next exercise')}
              onClick={() => {
                linkActiveExerciseWithNext(key)
                close()
              }}
            />
          )}
          {inGroup && (
            <ActionItem
              icon={Unlink}
              label={t('Retirer du superset', 'Remove from superset')}
              onClick={() => {
                unlinkActiveExercise(key)
                close()
              }}
            />
          )}
        </div>

        <div className="m3-list m3-list-high">
          <ActionItem
            icon={Trash2}
            destructive
            label={t("Supprimer l'exercice", 'Delete exercise')}
            onClick={() => {
              removeActiveExercise(key)
              close()
            }}
          />
        </div>
      </div>
    )
  }

  return (
    <>
      <Sheet
        open={Boolean(target && entry)}
        onOpenChange={(open) => !open && close()}
        elevated
        maxHeight="min(88dvh,calc(100%-3.25rem))"
      >
        {view && (
          <SheetHeader
            title={titles[view.subView]}
            description={def?.name ?? titles[view.subView]}
            showDescription={view.subView !== 'menu'}
            actions={
              view.subView !== 'menu' && (
                <IconButton icon={ArrowLeft} label={t('Retour', 'Back')} variant="standard" onClick={() => go('menu')} />
              )
            }
          />
        )}
        <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pb-4">{renderBody()}</div>
      </Sheet>

      <RestTimerKeypadDrawer
        open={restEditId !== null}
        onOpenChange={(open) => !open && setRestEditId(null)}
        initialSeconds={restEntry?.restSecondsOverride ?? settings.defaultRestSeconds}
        title={restEntry ? getExerciseById(restEntry.exerciseId)?.name : undefined}
        onConfirm={(secs) => restEditId && updateActiveExerciseRest(restEditId, secs)}
      />
    </>
  )
}
