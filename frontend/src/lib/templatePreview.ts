/**
 * Numbers of a workout's preview page (before starting it).
 * Shared by both interfaces (the classic one imports it with a relative path),
 * so it must only use relative imports; the exercise catalog and the prefilled
 * sets come from each interface (each has its own catalog registry).
 */
import type { BodyMuscleId } from '../features/stats/strengthlogBodyPaths'
import { effectiveSets, muscleIntensityLevel } from './muscleIntensity'

export interface PreviewExercise {
  exerciseId: string
  sets: Array<{ weightKg: number; reps: number; warmup: boolean }>
}

export interface TemplatePreviewStats {
  exerciseCount: number
  setCount: number
  repCount: number
  /** Times this workout was logged. */
  timesDone: number
  /** Average of the past times, else sets × (rest + 45 s per set). */
  estimatedMinutes: number
  /** 0–4 per muscle, same scale as the heatmap of one workout (effective working sets). */
  muscleLevels: Partial<Record<BodyMuscleId, number>>
}

interface Input {
  templateId: string
  exercises: PreviewExercise[]
  logs: Array<{ templateId?: string; durationMinutes: number }>
  muscles: (exerciseId: string) => { primary: BodyMuscleId[]; secondary: BodyMuscleId[] } | undefined
  restSeconds: (exerciseId: string) => number
  /** Weight of a set for its secondary muscles (setting, 0.5 by default). */
  secondaryWeight?: number
}

export function templatePreviewStats({ templateId, exercises, logs, muscles, restSeconds, secondaryWeight = 0.5 }: Input): TemplatePreviewStats {
  const done = logs.filter((l) => l.templateId === templateId && l.durationMinutes > 0)
  const setCount = exercises.reduce((n, e) => n + e.sets.length, 0)
  const repCount = exercises.reduce((n, e) => n + e.sets.reduce((r, s) => r + s.reps, 0), 0)
  const estimatedSeconds = exercises.reduce((n, e) => n + e.sets.length * (restSeconds(e.exerciseId) + 45), 0)
  const estimatedMinutes =
    done.length > 0
      ? Math.round(done.reduce((n, l) => n + l.durationMinutes, 0) / done.length)
      : Math.max(1, Math.round(estimatedSeconds / 60))

  const sets = new Map<BodyMuscleId, { primary: number; secondary: number }>()
  const add = (id: BodyMuscleId, key: 'primary' | 'secondary', n: number) => {
    const entry = sets.get(id) ?? { primary: 0, secondary: 0 }
    entry[key] += n
    sets.set(id, entry)
  }
  for (const e of exercises) {
    const m = muscles(e.exerciseId)
    const working = e.sets.filter((s) => !s.warmup).length
    if (!m || working === 0) continue
    for (const id of m.primary) add(id, 'primary', working)
    for (const id of m.secondary) if (!m.primary.includes(id)) add(id, 'secondary', working)
  }
  const muscleLevels: Partial<Record<BodyMuscleId, number>> = {}
  for (const [id, n] of sets) {
    muscleLevels[id] = Math.max(1, muscleIntensityLevel(effectiveSets(n.primary, n.secondary, secondaryWeight), 'day'))
  }

  return {
    exerciseCount: exercises.length,
    setCount,
    repCount,
    timesDone: done.length,
    estimatedMinutes,
    muscleLevels,
  }
}

/** "1 h 04" / "45 min" */
export function formatPreviewDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}
