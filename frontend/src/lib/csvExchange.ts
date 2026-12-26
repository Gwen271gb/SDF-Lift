import { getAllExercises, getCatalogLanguage, getExerciseById } from '@/data/exerciseCatalog'
import { WORKOUT_COLORS } from '@/data/workoutColors'
import { toLocalIso } from '@/lib/clock'
import { inferExerciseFromName } from '@/lib/exerciseInference'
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

/** RFC 4180 CSV: quoted cells may contain the delimiter, quotes ("") and line breaks (comments). */
function parseCsvRows(text: string): string[][] {
  const src = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const firstLine = src.slice(0, src.indexOf('\n') === -1 ? undefined : src.indexOf('\n'))
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','

  const rows: string[][] = []
  let cells: string[] = []
  let current = ''
  let inQuotes = false
  const endRow = () => {
    cells.push(current.trim())
    if (cells.some((c) => c.length > 0)) rows.push(cells)
    cells = []
    current = ''
  }
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i]
    if (ch === '"') {
      if (inQuotes && src[i + 1] === '"') {
        current += '"'
        i += 1
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else if (ch === '\n' && !inQuotes) {
      endRow()
    } else {
      current += ch
    }
  }
  endRow()
  return rows
}

const TRUE_RE = /^(true|yes|oui|1|x)$/i

/**
 * Start of a workout as a local ISO timestamp. Accepts epoch milliseconds or
 * seconds (StrengthLog's `start` column), `YYYY-MM-DD` (18:00 assumed) and
 * any date the browser can parse. Never goes through UTC (`toISOString`).
 */
function parseImportedDate(raw: string): { iso: string; ms: number | null } | null {
  const clean = raw.trim()
  if (/^\d{9,13}$/.test(clean)) {
    const n = Number(clean)
    const ms = clean.length >= 12 ? n : n * 1000
    return { iso: toLocalIso(new Date(ms)), ms }
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return { iso: `${clean}T18:00:00`, ms: null }
  const localIso = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/.exec(clean)
  if (localIso) return { iso: `${localIso[1]}T${localIso[2]}${localIso[3] ?? ':00'}`, ms: null }
  const parsed = new Date(clean)
  if (Number.isNaN(parsed.getTime())) return null
  return { iso: toLocalIso(parsed), ms: parsed.getTime() }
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
const MAX_CSV_ROWS = 100_000
const MAX_CSV_TEXT_CHARS = 120
const MAX_CSV_NOTE_CHARS = 2000

export interface CsvImportResult {
  workouts: LoggedWorkout[]
  newCustomExercises: ExerciseDefinition[]
  /** Custom exercises from an older import whose muscles were fixed (same id). */
  repairedCustomExercises: ExerciseDefinition[]
  setsCount: number
}

/** Id prefix of every workout created by a CSV import. */
export const IMPORTED_WORKOUT_ID_PREFIX = 'imp-'

/** Signature of a custom exercise created by the pre-v0.3.2 importer and never edited. */
function isUntouchedLegacyImport(ex: ExerciseDefinition): boolean {
  return (
    ex.isCustom === true &&
    /^custom-imp-.*-\d+$/.test(ex.id) &&
    ex.category === 'machine' &&
    ex.pattern === 'push' &&
    ex.primaryMuscles.length === 1 &&
    ex.primaryMuscles[0] === 'chest' &&
    ex.secondaryMuscles.length === 0
  )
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
    return { workouts: [], newCustomExercises: [], repairedCustomExercises: [], setsCount: 0 }
  }

  const headers = rows[0].map((h) => h.toLowerCase().trim())
  /** Exact header names win over partial matches (`workout` vs `workoutComment`). */
  const findCol = (exact: string[], partial: string[] = [], exclude?: RegExp) => {
    const byName = headers.findIndex((h) => exact.includes(h))
    if (byName >= 0) return byName
    return headers.findIndex(
      (h) => !(exclude && exclude.test(h)) && partial.some((c) => h.includes(c)),
    )
  }

  // StrengthLog export: workout,start,end,exercise,specialset,weight,reps,warmup,
  // max,fail,checked,setComment,workoutComment,form,sleep,calories,stress
  const dateCol = findCol(['start', 'date', 'started', 'start time'], ['date', 'start', 'time'], /end|duration/)
  const endCol = findCol(['end', 'end time', 'ended'])
  const titleCol = findCol(['workout', 'workout name', 'title', 'séance'], ['workout', 'séance', 'title', 'routine'], /comment|note|volume/)
  const exCol = findCol(['exercise', 'exercice', 'exercise name'], ['exercise', 'exercice'])
  const weightCol = findCol(['weight', 'poids', 'kg', 'charge'], ['weight', 'poids', 'kg', 'charge'], /volume|body/)
  const repsCol = findCol(['reps', 'rep', 'répétitions'], ['rep', 'répétition'])
  const warmupCol = findCol(['warmup', 'warm-up', 'is warmup', 'échauffement'])
  const setTypeCol = findCol(['type', 'set type', 'specialset', 'special set'], ['set type'])
  const rpeCol = findCol(['rpe'], ['rpe'])
  const rirCol = findCol(['rir'], ['rir'])
  const noteCol = findCol(['setcomment', 'set comment', 'note', 'notes', 'comment'], ['note', 'comment'], /workout/)
  const workoutNoteCol = findCol(['workoutcomment', 'workout comment', 'workout note', 'workout notes'])
  const durationCol = findCol(['duration', 'durée'], ['duration', 'durée'])
  const colorCol = findCol(['color', 'couleur'], ['color', 'couleur'])

  if (exCol < 0 || weightCol < 0 || repsCol < 0) {
    throw new Error(
      getCatalogLanguage() === 'en'
        ? 'Required columns not found (Exercise, Weight, Reps).'
        : 'Colonnes requises introuvables (Exercise, Weight, Reps).',
    )
  }

  const allKnown = getAllExercises(true)
  const nameToId = new Map<string, string>()
  for (const ex of allKnown) {
    for (const n of [ex.nameEn, ex.nameFr, ex.name]) {
      if (n) nameToId.set(n.trim().toLowerCase(), ex.id)
    }
  }
  const createdCustom: ExerciseDefinition[] = []

  const knownById = new Map(allKnown.map((ex) => [ex.id, ex]))
  const repairedCustom: ExerciseDefinition[] = []
  const repairedIds = new Set<string>()

  const resolveExerciseId = (rawName: string): string => {
    const clean = rawName.trim().slice(0, MAX_CSV_TEXT_CHARS)
    const key = clean.toLowerCase()
    if (Object.prototype.hasOwnProperty.call(STRENGTHLOG_ALIASES, key)) {
      return STRENGTHLOG_ALIASES[key]
    }
    if (nameToId.has(key)) {
      const id = nameToId.get(key)!
      // Exercises created by imports before v0.3.2 all got "machine / chest":
      // give them the muscles guessed from their name.
      const known = knownById.get(id)
      if (known && isUntouchedLegacyImport(known) && !repairedIds.has(id)) {
        const inferred = inferExerciseFromName(known.name)
        if (inferred.primaryMuscles.length > 0) {
          repairedIds.add(id)
          repairedCustom.push({ ...known, ...inferred })
        }
      }
      return id
    }

    // Same name = same id, so importing again reuses the exercise instead of duplicating it.
    const slug = `custom-imp-${key.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}`
    const created: ExerciseDefinition = {
      id: slug,
      name: clean,
      ...inferExerciseFromName(clean),
      isCustom: true,
    }
    createdCustom.push(created)
    nameToId.set(key, slug)
    return slug
  }

  const workoutMap = new Map<
    string,
    {
      id: string
      title: string
      colorId: WorkoutColorToken
      startedAt: string
      durationMinutes: number
      notes?: string
      entriesMap: Map<string, SetLog[]>
    }
  >()

  let setsCount = 0
  const fallbackDate = `${toLocalIso(new Date()).slice(0, 10)}T18:00:00`

  const maxRow = Math.min(rows.length, MAX_CSV_ROWS + 1)
  for (let i = 1; i < maxRow; i += 1) {
    const row = rows[i]
    const rawEx = row[exCol]?.trim().slice(0, MAX_CSV_TEXT_CHARS)
    if (!rawEx) continue

    const rawDate = dateCol >= 0 ? (row[dateCol] ?? '').trim() : ''
    const start = rawDate ? parseImportedDate(rawDate) : null
    const isoDate = start?.iso ?? fallbackDate

    const workoutTitle =
      titleCol >= 0 && row[titleCol]?.trim()
        ? row[titleCol].trim().slice(0, MAX_CSV_TEXT_CHARS)
        : getCatalogLanguage() === 'en'
        ? 'Imported workout'
        : 'Séance importée'

    const parsedWeight = parseFloat((row[weightCol] ?? '0').replace(',', '.'))
    const weightVal =
      Number.isFinite(parsedWeight) && parsedWeight >= 0 && parsedWeight <= 10_000 ? parsedWeight : 0
    const parsedReps = parseInt(row[repsCol] ?? '0', 10)
    const repsVal = Number.isFinite(parsedReps) ? Math.min(10_000, parsedReps) : 0
    if (repsVal <= 0) continue

    const rawType = setTypeCol >= 0 ? (row[setTypeCol] ?? '').toLowerCase() : ''
    const warmupFlag = warmupCol >= 0 && TRUE_RE.test((row[warmupCol] ?? '').trim())
    const setType: SetType =
      warmupFlag || rawType.includes('warm') || rawType.includes('échauff')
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
      noteCol >= 0 && row[noteCol]?.trim() ? row[noteCol].trim().slice(0, MAX_CSV_NOTE_CHARS) : undefined

    let durationRaw = durationCol >= 0 && row[durationCol] ? parseInt(row[durationCol], 10) : NaN
    if (!Number.isFinite(durationRaw) && start?.ms != null && endCol >= 0) {
      const end = parseImportedDate(row[endCol] ?? '')
      if (end?.ms != null) durationRaw = Math.round((end.ms - start.ms) / 60000)
    }

    // One workout = one start time (StrengthLog) or, for date-only files, one day + title.
    const workoutKey = `${rawDate || isoDate.slice(0, 10)}::${workoutTitle}`
    let bucket = workoutMap.get(workoutKey)
    if (!bucket) {
      const workoutNote = workoutNoteCol >= 0 ? (row[workoutNoteCol] ?? '').trim().slice(0, MAX_CSV_NOTE_CHARS) : ''
      bucket = {
        // Stable id: importing the same file twice does not duplicate workouts.
        id:
          start?.ms != null
            ? `${IMPORTED_WORKOUT_ID_PREFIX}sl-${start.ms}`
            : `${IMPORTED_WORKOUT_ID_PREFIX}${isoDate.slice(0, 16).replace(/[^0-9]/g, '')}-${slugify(workoutTitle)}`,
        title: workoutTitle,
        colorId: resolveImportedColor(colorCol >= 0 ? row[colorCol] : undefined),
        startedAt: isoDate,
        durationMinutes:
          Number.isFinite(durationRaw) && durationRaw > 5 ? durationRaw : 65,
        notes: workoutNote || undefined,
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

  const workouts: LoggedWorkout[] = Array.from(workoutMap.values())
    .map((val) => {
      const entries: LoggedExerciseEntry[] = Array.from(
        val.entriesMap.entries(),
      ).map(([exerciseId, sets]) => ({ exerciseId, sets }))
      return {
        id: val.id,
        title: val.title,
        colorId: val.colorId,
        startedAt: val.startedAt,
        durationMinutes: val.durationMinutes,
        entries,
        ...(val.notes ? { notes: val.notes } : {}),
      }
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))

  return { workouts, newCustomExercises: createdCustom, repairedCustomExercises: repairedCustom, setsCount }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32)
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
