import { useState } from 'react'
import { AlertTriangle, Check, Clock, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ColorSwatchPicker } from '@/components/ui/ColorSwatchPicker'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { Slider } from '@/components/ui/Slider'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import {
  CHECK_IN_MAX,
  CHECK_IN_MID,
  CHECK_IN_MIN,
  CHECK_IN_SCALES,
  checkFinishTimes,
  checkInMark,
  cleanCheckIn,
  formatFinishDuration,
  initialFinishTimes,
  joinLocalIso,
  splitLocalIso,
  type WorkoutCheckIn,
} from '@/lib/finishWorkout'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData, type FinishSessionOptions } from '@/store/AppDataContext'

interface Props {
  /** Correcting a workout already in the log. */
  editing: boolean
  /** Free workout: offer to keep it as a template. */
  canSaveAsTemplate: boolean
  initialNotes?: string
  initialCheckIn?: WorkoutCheckIn
  onBack: () => void
  onSave: (options: FinishSessionOptions) => void
}

/**
 * "Finish workout" page: start / end (fix a timer stopped late), name and
 * color, comment and the three check-in sliders.
 */
export function FinishWorkoutView({
  editing,
  canSaveAsTemplate,
  initialNotes,
  initialCheckIn,
  onBack,
  onSave,
}: Props) {
  const { activeSession, updateActiveSessionMeta } = useAppData()
  const { t, lang } = useI18n()
  const [times, setTimes] = useState(() => {
    const s = activeSession
    const seconds = s?.editingLogId ? (s.editDurationMinutes ?? 1) * 60 : (s?.elapsedSeconds ?? 0)
    return initialFinishTimes(s?.startedAtIso ?? '', seconds)
  })
  const [notes, setNotes] = useState(initialNotes ?? '')
  const [checkIn, setCheckIn] = useState<WorkoutCheckIn>(initialCheckIn ?? {})
  const [saveAsTemplate, setSaveAsTemplate] = useState(false)
  const [colorsOpen, setColorsOpen] = useState(false)
  const [confirmLong, setConfirmLong] = useState(false)

  if (!activeSession) return null

  const start = splitLocalIso(times.startIso)
  const end = splitLocalIso(times.endIso)
  const check = checkFinishTimes(times.startIso, times.endIso)
  const color = getWorkoutColor(activeSession.colorId)

  const setStart = (date: string, time: string) => {
    if (!date || !time) return
    setConfirmLong(false)
    setTimes((prev) => ({ ...prev, startIso: joinLocalIso(date, time) }))
  }
  const setEnd = (date: string, time: string) => {
    if (!date || !time) return
    setConfirmLong(false)
    setTimes((prev) => ({ ...prev, endIso: joinLocalIso(date, time) }))
  }

  const save = () => {
    if (!check.valid) return
    if (check.long && !confirmLong) {
      setConfirmLong(true)
      return
    }
    onSave({
      startedAtIso: times.startIso,
      durationMinutes: check.minutes,
      notes,
      checkIn: cleanCheckIn(checkIn),
      saveAsTemplate: canSaveAsTemplate && saveAsTemplate,
    })
  }

  const inputClass =
    'min-w-0 rounded-full bg-surface-container-highest px-3 py-2 text-body-large text-on-surface tabular-nums outline-none [color-scheme:dark] focus:ring-2 focus:ring-primary'

  return (
    <div className="space-y-4 pb-16" data-finish-workout="true">
      <PageHeader
        title={editing ? t('Modifier la séance', 'Edit workout') : t('Terminer la séance', 'Finish workout')}
        onBack={onBack}
      />

      {/* Name and color */}
      <section className="space-y-3 rounded-[28px] bg-surface-container p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setColorsOpen((v) => !v)}
            aria-label={t('Couleur de la séance', 'Workout color')}
            aria-expanded={colorsOpen}
            className="h-10 w-10 shrink-0 rounded-full ring-2 ring-outline-variant ring-offset-2 ring-offset-surface-container"
            style={{ backgroundColor: color.hex }}
          />
          <input
            type="text"
            value={activeSession.title}
            onChange={(e) => updateActiveSessionMeta({ title: e.target.value })}
            aria-label={t('Nom de la séance', 'Workout name')}
            placeholder={t('Séance libre', 'Free workout')}
            className="min-w-0 flex-1 bg-transparent text-headline-small-emphasized text-on-surface outline-none placeholder:text-outline"
          />
        </div>
        {colorsOpen && (
          <ColorSwatchPicker
            options={WORKOUT_COLORS.map((c) => ({ value: c.id, color: c.hex, label: getWorkoutColor(c.id).defaultTag }))}
            value={activeSession.colorId}
            onChange={(id) => {
              updateActiveSessionMeta({ colorId: id })
              setColorsOpen(false)
            }}
          />
        )}
      </section>

      {/* Start / end */}
      <section className="space-y-3 rounded-[28px] bg-surface-container p-4">
        <TimeRow
          label={t('Début', 'Start')}
          date={start.date}
          time={start.time}
          inputClass={inputClass}
          onChange={setStart}
        />
        <TimeRow
          label={t('Fin', 'End')}
          date={end.date}
          time={end.time}
          inputClass={inputClass}
          onChange={setEnd}
          invalid={!check.valid}
        />
        <div
          className={cn(
            'flex items-center justify-between rounded-[20px] px-4 py-3',
            check.valid ? 'bg-primary-container text-on-primary-container' : 'bg-error-container text-on-error-container',
          )}
        >
          <span className="flex items-center gap-2 text-label-large">
            <Clock className="h-4 w-4" />
            {t('Durée', 'Duration')}
          </span>
          <span className="text-title-large-emphasized tabular-nums" data-finish-duration="true">
            {formatFinishDuration(check.minutes)}
          </span>
        </div>
        {!check.valid && (
          <p className="px-1 text-body-small text-error" role="alert">
            {t('La fin doit être après le début.', 'The end must be after the start.')}
          </p>
        )}
      </section>

      {/* Comment */}
      <section className="rounded-[28px] bg-surface-container p-4">
        <label className="block space-y-2">
          <span className="text-title-small-emphasized text-on-surface">{t('Commentaire', 'Comment')}</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={t('Comment s’est passée la séance ?', 'How did the workout go?')}
            className="block w-full resize-none rounded-[20px] bg-surface-container-highest px-4 py-3 text-body-large text-on-surface outline-none placeholder:text-outline focus:ring-2 focus:ring-primary"
          />
        </label>
      </section>

      {/* Check-in sliders: saved only once moved */}
      <section className="space-y-5 rounded-[28px] bg-surface-container p-4">
        {CHECK_IN_SCALES.map((scale) => {
          const value = checkIn[scale.key]
          const set = value !== undefined
          const label = lang === 'en' ? scale.label[1] : scale.label[0]
          return (
            <div key={scale.key} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-title-small-emphasized text-on-surface">{label}</span>
                {set ? (
                  <span className="flex items-center gap-1">
                    <span className="text-label-large text-primary">{checkInMark(scale.key, value, lang)}</span>
                    <IconButton
                      icon={X}
                      size="xs"
                      label={t(`Effacer ${label}`, `Clear ${label}`)}
                      onClick={() => setCheckIn((prev) => ({ ...prev, [scale.key]: undefined }))}
                    />
                  </span>
                ) : (
                  <span className="text-label-medium text-outline">{t('Non renseigné', 'Not set')}</span>
                )}
              </div>
              <div className={cn(!set && 'opacity-45')}>
                <Slider
                  value={value ?? CHECK_IN_MID}
                  min={CHECK_IN_MIN}
                  max={CHECK_IN_MAX}
                  label={label}
                  formatValue={(v) => checkInMark(scale.key, v, lang)}
                  onChange={(v) => setCheckIn((prev) => ({ ...prev, [scale.key]: v }))}
                />
              </div>
              <div className="flex justify-between text-label-small text-on-surface-variant">
                {scale.marks.map((m) => (
                  <span key={m[0]}>{lang === 'en' ? m[1] : m[0]}</span>
                ))}
              </div>
            </div>
          )
        })}
      </section>

      {canSaveAsTemplate && (
        <section className="flex items-center justify-between gap-3 rounded-[28px] bg-surface-container px-4 py-3">
          <div>
            <p className="text-title-small-emphasized text-on-surface">{t('Enregistrer en tant que modèle', 'Save as template')}</p>
            <p className="text-body-small text-on-surface-variant">{t('Réutilisable dans Mes workouts', 'Reusable in My workouts')}</p>
          </div>
          <ToggleSwitch
            checked={saveAsTemplate}
            ariaLabel={t('Enregistrer en tant que modèle', 'Save as template')}
            onChange={setSaveAsTemplate}
          />
        </section>
      )}

      {confirmLong && (
        <div className="flex items-start gap-3 rounded-[24px] bg-tertiary-container p-4 text-on-tertiary-container" role="alert">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <p className="text-body-medium">
            {t(
              `Cette séance dure ${formatFinishDuration(check.minutes)}. Le chrono est peut-être resté lancé : vérifie l’heure de fin.`,
              `This workout lasts ${formatFinishDuration(check.minutes)}. The timer may have kept running: check the end time.`,
            )}
          </p>
        </div>
      )}

      <Button
        size="md"
        variant="success"
        fullWidth
        icon={Check}
        disabled={!check.valid}
        data-haptic="success"
        data-haptic-category="workoutFinish"
        onClick={save}
      >
        {confirmLong
          ? t('Enregistrer quand même', 'Save anyway')
          : editing
            ? t('Enregistrer les modifications', 'Save changes')
            : t('Enregistrer la séance', 'Save workout')}
      </Button>
    </div>
  )
}

function TimeRow({
  label,
  date,
  time,
  inputClass,
  onChange,
  invalid = false,
}: {
  label: string
  date: string
  time: string
  inputClass: string
  onChange: (date: string, time: string) => void
  invalid?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="w-12 shrink-0 text-label-large text-on-surface-variant">{label}</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        <input
          type="date"
          value={date}
          aria-label={`${label} : date`}
          onChange={(e) => onChange(e.target.value, time)}
          className={cn(inputClass, 'flex-1', invalid && 'ring-2 ring-error')}
        />
        <input
          type="time"
          value={time}
          aria-label={`${label} : heure`}
          onChange={(e) => onChange(date, e.target.value)}
          className={cn(inputClass, 'w-[7.5rem] shrink-0', invalid && 'ring-2 ring-error')}
        />
      </div>
    </div>
  )
}
