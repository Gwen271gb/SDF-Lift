import { useState } from 'react'
import { AlertTriangle, Check, Clock, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { PageHeader } from '@/components/ui/PageHeader'
import { Slider } from '@/components/ui/Slider'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { getWorkoutColor, WORKOUT_COLORS } from '@/data/workoutColors'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useAppData, type FinishSessionOptions } from '@/store/AppDataContext'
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
} from '../../../../src/lib/finishWorkout'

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
 * "Finish workout" page (Bento): start / end (fix a timer stopped late), name
 * and color, comment and the three check-in sliders.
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
    'min-w-0 rounded-xl border border-white/[0.08] bg-black/45 px-2.5 py-2 text-[14px] font-semibold text-white tabular-nums outline-none [color-scheme:dark] focus:border-white/40'

  return (
    <div className="space-y-3 pb-16" data-finish-workout="true">
      <PageHeader
        title={editing ? t('Modifier la séance', 'Edit workout') : t('Terminer la séance', 'Finish workout')}
        onBack={onBack}
      />

      {/* Name and color */}
      <section className="bento-surface space-y-3 rounded-[20px] p-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setColorsOpen((v) => !v)}
            aria-label={t('Couleur de la séance', 'Workout color')}
            aria-expanded={colorsOpen}
            className="h-8 w-8 shrink-0 rounded-full border-2 border-white/20"
            style={{ backgroundColor: color.hex }}
          />
          <input
            type="text"
            value={activeSession.title}
            onChange={(e) => updateActiveSessionMeta({ title: e.target.value })}
            aria-label={t('Nom de la séance', 'Workout name')}
            placeholder={t('Séance libre', 'Free workout')}
            className="min-w-0 flex-1 bg-transparent text-[20px] font-bold tracking-tight text-white outline-none placeholder:text-zinc-600"
          />
        </div>
        {colorsOpen && (
          <div className="grid grid-cols-8 gap-1.5">
            {WORKOUT_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  updateActiveSessionMeta({ colorId: c.id })
                  setColorsOpen(false)
                }}
                aria-label={getWorkoutColor(c.id).defaultTag}
                className={cn(
                  'flex h-8 w-full items-center justify-center rounded-lg border',
                  activeSession.colorId === c.id ? 'scale-105 border-white ring-2 ring-white/30' : 'border-white/10 opacity-75',
                )}
                style={{ backgroundColor: c.hex }}
              >
                {activeSession.colorId === c.id && <Check className="h-3.5 w-3.5 text-black" strokeWidth={3} />}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Start / end */}
      <section className="bento-surface space-y-2.5 rounded-[20px] p-4">
        <TimeRow label={t('Début', 'Start')} date={start.date} time={start.time} inputClass={inputClass} onChange={setStart} />
        <TimeRow
          label={t('Fin', 'End')}
          date={end.date}
          time={end.time}
          inputClass={inputClass}
          onChange={setEnd}
          invalid={!check.valid}
        />
        <div className="flex items-center justify-between border-t border-white/[0.06] pt-3">
          <span className="flex items-center gap-1.5 text-[12px] text-zinc-400">
            <Clock className="h-3.5 w-3.5" />
            {t('Durée', 'Duration')}
          </span>
          <span
            className={cn('text-[20px] font-bold tabular-nums', check.valid ? 'text-white' : 'text-rose-400')}
            data-finish-duration="true"
          >
            {formatFinishDuration(check.minutes)}
          </span>
        </div>
        {!check.valid && (
          <p className="text-[12px] text-rose-400" role="alert">
            {t('La fin doit être après le début.', 'The end must be after the start.')}
          </p>
        )}
      </section>

      {/* Comment */}
      <section className="bento-surface rounded-[20px] p-4">
        <label className="block space-y-2">
          <span className="text-[13px] font-semibold text-white">{t('Commentaire', 'Comment')}</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={t('Comment s’est passée la séance ?', 'How did the workout go?')}
            className="block w-full resize-none rounded-xl border border-white/[0.08] bg-black/45 px-3 py-2.5 text-[14px] text-white outline-none placeholder:text-zinc-600 focus:border-white/40"
          />
        </label>
      </section>

      {/* Check-in sliders: saved only once moved */}
      <section className="bento-surface space-y-5 rounded-[20px] p-4">
        {CHECK_IN_SCALES.map((scale) => {
          const value = checkIn[scale.key]
          const set = value !== undefined
          const label = lang === 'en' ? scale.label[1] : scale.label[0]
          return (
            <div key={scale.key} className="space-y-2">
              <div className="flex h-7 items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-white">{label}</span>
                {set ? (
                  <span className="flex items-center gap-1">
                    <span className="text-[12px] font-semibold text-white">{checkInMark(scale.key, value, lang)}</span>
                    <IconButton
                      icon={X}
                      variant="plain"
                      size="xs"
                      label={t(`Effacer ${label}`, `Clear ${label}`)}
                      onClick={() => setCheckIn((prev) => ({ ...prev, [scale.key]: undefined }))}
                    />
                  </span>
                ) : (
                  <span className="text-[11px] text-zinc-600">{t('Non renseigné', 'Not set')}</span>
                )}
              </div>
              <div className={cn(!set && 'opacity-40')}>
                <Slider
                  value={value ?? CHECK_IN_MID}
                  min={CHECK_IN_MIN}
                  max={CHECK_IN_MAX}
                  label={label}
                  formatValue={(v) => checkInMark(scale.key, v, lang)}
                  onChange={(v) => setCheckIn((prev) => ({ ...prev, [scale.key]: v }))}
                />
              </div>
              <div className="flex justify-between text-[11px] text-zinc-500">
                {scale.marks.map((m) => (
                  <span key={m[0]}>{lang === 'en' ? m[1] : m[0]}</span>
                ))}
              </div>
            </div>
          )
        })}
      </section>

      {canSaveAsTemplate && (
        <section className="bento-surface flex items-center justify-between gap-3 rounded-[20px] px-4 py-3">
          <div>
            <p className="text-[13px] font-semibold text-white">{t('Enregistrer en tant que modèle', 'Save as template')}</p>
            <p className="text-[11px] text-zinc-500">{t('Réutilisable dans Mes workouts', 'Reusable in My workouts')}</p>
          </div>
          <ToggleSwitch
            checked={saveAsTemplate}
            ariaLabel={t('Enregistrer en tant que modèle', 'Save as template')}
            onChange={setSaveAsTemplate}
          />
        </section>
      )}

      {confirmLong && (
        <div className="flex items-start gap-3 rounded-[18px] border border-amber-400/30 bg-amber-400/10 p-4" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="text-[13px] text-amber-100">
            {t(
              `Cette séance dure ${formatFinishDuration(check.minutes)}. Le chrono est peut-être resté lancé : vérifie l’heure de fin.`,
              `This workout lasts ${formatFinishDuration(check.minutes)}. The timer may have kept running: check the end time.`,
            )}
          </p>
        </div>
      )}

      <Button
        size="xl"
        variant="confirm"
        icon={Check}
        className="w-full"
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
      <span className="w-12 shrink-0 text-[12px] text-zinc-400">{label}</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        <input
          type="date"
          value={date}
          aria-label={`${label} : date`}
          onChange={(e) => onChange(e.target.value, time)}
          className={cn(inputClass, 'flex-1', invalid && 'border-rose-500/60')}
        />
        <input
          type="time"
          value={time}
          aria-label={`${label} : heure`}
          onChange={(e) => onChange(date, e.target.value)}
          className={cn(inputClass, 'w-[6.25rem] shrink-0', invalid && 'border-rose-500/60')}
        />
      </div>
    </div>
  )
}
