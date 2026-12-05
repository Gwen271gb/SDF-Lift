import { getAllExercises, getCatalogLanguage, getExerciseById } from '@/data/exerciseCatalog'
import { WORKOUT_COLORS } from '@/data/workoutColors'
import { computeWorkoutTotals } from '@/lib/statsEngine'
import type {
  ExerciseDefinition,
  LoggedExerciseEntry,
  LoggedWorkout,
  SetLog,
  SetType,
  WorkoutColorToken,
} from '@/types/workout'

const STRENGTHLOG_ALIASES: Record<string, string> = {
  'bench press': 'bench-press',
  'barbell bench press': 'bench-press',
  'incline dumbbell press': 'incline-db-press',
  'incline machine chest press': 'incline-machine-press',
  'machine chest fly': 'machine-chest-fly',
  'cable chest fly': 'cable-fly',
  'weighted dips': 'weighted-dips',
  'overhead press': 'ohp-barbell',
  'dumbbell shoulder press': 'db-shoulder-press',
  'cable lateral raise': 'cable-lateral-raise',
  'cable front raise': 'cable-front-raise',
  'reverse cable fly': 'reverse-cable-fly',
  'lat pulldown': 'lat-pulldown',
  'weighted pull-ups': 'weighted-pullups',
  'barbell row': 'barbell-row',
  'machine pullover': 'machine-pullover',
  'seated cable row': 'seated-cable-row',
  'face pull': 'face-pull',
  'incline dumbbell curl': 'incline-db-curl',
  'ez bar curl': 'ez-bar-curl',
  'hammer curl': 'hammer-curl',
  'triceps pushdown with rope': 'triceps-rope-pushdown',
  'triceps pushdown with bar': 'triceps-bar-pushdown',
  'skull crusher': 'skull-crusher',
  squat: 'barbell-squat',
  'barbell squat': 'barbell-squat',
  'leg press': 'leg-press',
  'leg extension': 'leg-extension',
  'seated leg curl': 'seated-leg-curl',
  'lying leg curl': 'lying-leg-curl',
  'smith machine romanian deadlift': 'smith-rdl',
  deadlift: 'deadlift',
  'hip thrust machine': 'hip-thrust-machine',
  'hip adduction machine': 'hip-adduction',
  'hip abduction machine': 'hip-abduction',
  'standing calf raise': 'standing-calf-raise',
  'cable crunch': 'cable-crunch',
  'hanging leg raise': 'hanging-leg-raise',
}

function parseCsvRows(text: string): string[][] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const nonEmpty = lines.filter((l) => l.trim().length > 0)
  if (nonEmpty.length === 0) return []

  const first = nonEmpty[0]
  const delimiter =
    (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0)
      ? ';'
      : ','

  const rows: string[][] = []
  for (const line of nonEmpty) {
    const cells: string[] = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i += 1
        } else {
          inQuotes = !inQuotes
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim())
        current = ''
      } else {
        current += ch
      }
    }
    cells.push(current.trim())
    rows.push(cells)
  }
  return rows
}

const VALID_COLOR_IDS = new Set<string>(WORKOUT_COLORS.map((c) => c.id))

function resolveImportedColor(raw?: string): WorkoutColorToken {
  const clean = raw?.trim().toLowerCase()
  if (clean && VALID_COLOR_IDS.has(clean)) {
    return clean as WorkoutColorToken
  }
  return 'indigo'
}

export const MAX_CSV_IMPORT_BYTES = 5 * 1024 * 1024

export interface CsvImportResult {
  workouts: LoggedWorkout[]
  newCustomExercises: ExerciseDefinition[]
  setsCount: number
}

/**
 * Parse un export CSV StrengthLog (ou générique) en séances + exercices personnalisés manquants.
 */
export function parseStrengthLogCsv(csvText: string): CsvImportResult {
  if (
    csvText.length > MAX_CSV_IMPORT_BYTES ||
    new TextEncoder().encode(csvText).byteLength > MAX_CSV_IMPORT_BYTES
  ) {
    throw new Error(
      getCatalogLanguage() === 'en'
        ? 'CSV file is too large (max 5 MB).'
        : 'Fichier CSV trop volumineux (5 Mo maximum).',
    )
  }
  const rows = parseCsvRows(csvText)
  if (rows.length < 2) {
    return { workouts: [], newCustomExercises: [], setsCount: 0 }
  }

  const headers = rows[0].map((h) => h.toLowerCase().trim())
  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)))

  const dateCol = findCol(['date', 'started', 'time'])
  const titleCol = findCol(['workout', 'séance', 'title', 'routine'])
  const exCol = findCol(['exercise', 'exercice'])
  const weightCol = findCol(['weight', 'poids', 'kg', 'charge'])
  const repsCol = findCol(['rep', 'répétition'])
  const setTypeCol = findCol(['type', 'warmup', 'warm-up'])
  const rpeCol = findCol(['rpe'])
  const rirCol = findCol(['rir'])
  const noteCol = findCol(['note', 'comment'])
  const durationCol = findCol(['duration', 'durée'])
  const colorCol = findCol(['color', 'couleur'])

  if (exCol < 0 || weightCol < 0 || repsCol < 0) {
    throw new Error(
      getCatalogLanguage() === 'en'
        ? 'Required columns not found (Exercise, Weight, Reps).'
        : 'Colonnes requises introuvables (Exercise, Weight, Reps).',
    )
  }

  const allKnown = getAllExercises(true)
  const nameToId = new Map<string, string>(
    allKnown.map((ex) => [ex.name.toLowerCase(), ex.id]),
  )
  const createdCustom: ExerciseDefinition[] = []

  const resolveExerciseId = (rawName: string): string => {
    const clean = rawName.trim()
    const key = clean.toLowerCase()
    if (nameToId.has(key)) return nameToId.get(key)!
    if (STRENGTHLOG_ALIASES[key]) return STRENGTHLOG_ALIASES[key]

    const slug = `custom-imp-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 28)}-${createdCustom.length + 1}`
    const created: ExerciseDefinition = {
      id: slug,
      name: clean,
      category: 'machine',
      pattern: 'push',
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
      isCustom: true,
    }
    createdCustom.push(created)
    nameToId.set(key, slug)
    return slug
  }

  const workoutMap = new Map<
    string,
    {
      title: string
      colorId: WorkoutColorToken
      startedAt: string
      durationMinutes: number
      entriesMap: Map<string, SetLog[]>
    }
  >()

  let setsCount = 0

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i]
    const rawEx = row[exCol]?.trim()
    if (!rawEx) continue

    const rawDate =
      dateCol >= 0 && row[dateCol]
        ? row[dateCol].trim()
        : new Date().toISOString().slice(0, 10)
    const parsedDate = new Date(rawDate)
    const isoDate = Number.isNaN(parsedDate.getTime())
      ? `${rawDate.slice(0, 10)}T18:00:00`
      : parsedDate.toISOString().slice(0, 19)

    const workoutTitle =
      titleCol >= 0 && row[titleCol]?.trim()
        ? row[titleCol].trim()
        : getCatalogLanguage() === 'en'
        ? 'Imported workout'
        : 'Séance importée'

    const weightVal =
      parseFloat((row[weightCol] ?? '0').replace(',', '.')) || 0
    const repsVal = parseInt(row[repsCol] ?? '0', 10) || 0
    if (repsVal <= 0) continue

    const rawType = setTypeCol >= 0 ? (row[setTypeCol] ?? '').toLowerCase() : ''
    const setType: SetType = rawType.includes('warm')
      ? 'warmup'
      : rawType.includes('drop')
        ? 'dropset'
        : 'working'

    const rpeVal =
      rpeCol >= 0 && row[rpeCol]
        ? parseFloat(row[rpeCol].replace(',', '.'))
        : undefined
    const rirVal =
      rirCol >= 0 && row[rirCol]
        ? parseFloat(row[rirCol].replace(',', '.'))
        : undefined
    const noteVal =
      noteCol >= 0 && row[noteCol]?.trim() ? row[noteCol].trim() : undefined

    const durationRaw =
      durationCol >= 0 && row[durationCol]
        ? parseInt(row[durationCol], 10)
        : 65

    const workoutKey = `${isoDate.slice(0, 10)}::${workoutTitle}`
    let bucket = workoutMap.get(workoutKey)
    if (!bucket) {
      bucket = {
        title: workoutTitle,
        colorId: resolveImportedColor(colorCol >= 0 ? row[colorCol] : undefined),
        startedAt: isoDate,
        durationMinutes:
          Number.isFinite(durationRaw) && durationRaw > 5 ? durationRaw : 65,
        entriesMap: new Map(),
      }
      workoutMap.set(workoutKey, bucket)
    }

    const exId = resolveExerciseId(rawEx)
    const setsArr = bucket.entriesMap.get(exId) ?? []
    setsArr.push({
      id: `imp-s-${i}-${setsCount}`,
      weightKg: weightVal,
      reps: repsVal,
      setType,
      isWarmup: setType === 'warmup',
      rpe: Number.isFinite(rpeVal) ? rpeVal : undefined,
      rir: Number.isFinite(rirVal) ? rirVal : undefined,
      note: noteVal,
    })
    bucket.entriesMap.set(exId, setsArr)
    setsCount += 1
  }

  const workouts: LoggedWorkout[] = Array.from(workoutMap.entries()).map(
    ([, val], idx) => {
      const entries: LoggedExerciseEntry[] = Array.from(
        val.entriesMap.entries(),
      ).map(([exerciseId, sets]) => ({ exerciseId, sets }))
      return {
        id: `imp-w-${Date.now().toString(36)}-${idx}`,
        title: val.title,
        colorId: val.colorId,
        startedAt: val.startedAt,
        durationMinutes: val.durationMinutes,
        entries,
      }
    },
  )

  return { workouts, newCustomExercises: createdCustom, setsCount }
}

const PURE_NUMBER_RE = /^[+-]?\d+(\.\d+)?$/
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/

function escapeCsvCell(val: string | number | undefined): string {
  let s = val === undefined ? '' : String(val)
  if (s.length > 0 && FORMULA_PREFIX_RE.test(s) && !PURE_NUMBER_RE.test(s)) {
    s = `'${s}`
  }
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function exportLogsToCsv(logs: LoggedWorkout[]): string {
  const header = [
    'Date',
    'Workout Name',
    'Color',
    'Duration (min)',
    'Exercise Name',
    'Set Order',
    'Set Type',
    'Weight (kg)',
    'Reps',
    'RIR',
    'Set Note',
    'Workout Volume (kg)',
  ].join(',')

  const lines = [header]
  const sorted = [...logs].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  )

  for (const w of sorted) {
    const totals = computeWorkoutTotals(w)
    for (const entry of w.entries) {
      const exName = getExerciseById(entry.exerciseId)?.name ?? entry.exerciseId
      entry.sets.forEach((s, idx) => {
        lines.push(
          [
            escapeCsvCell(w.startedAt.slice(0, 10)),
            escapeCsvCell(w.title),
            escapeCsvCell(w.colorId),
            escapeCsvCell(w.durationMinutes),
            escapeCsvCell(exName),
            escapeCsvCell(idx + 1),
            escapeCsvCell(s.setType ?? (s.isWarmup ? 'warmup' : 'working')),
            escapeCsvCell(s.weightKg),
            escapeCsvCell(s.reps),
            escapeCsvCell(s.rir),
            escapeCsvCell(s.note),
            escapeCsvCell(totals.liftedKg),
          ].join(','),
        )
      })
    }
  }

  return lines.join('\n')
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string,
) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
