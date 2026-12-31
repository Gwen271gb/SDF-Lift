import { STRENGTHLOG_EXTENDED_EXERCISES } from '@/data/strengthlogExercises'
import type { BodyMuscleId } from '@/features/stats/strengthlogBodyPaths'
import type { AppLanguage, ExerciseDefinition } from '@/types/workout'

export const MUSCLE_LABELS_FR: Record<BodyMuscleId, string> = {
  neck: 'Cou',
  trapezius: 'Trapèzes',
  shoulders: 'Épaules',
  chest: 'Pectoraux',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Avant-bras',
  abs: 'Abdominaux',
  obliques: 'Obliques',
  upper_back: 'Haut du dos',
  lats: 'Dorsaux',
  lower_back: 'Lombaires',
  glutes: 'Fessiers',
  abductors: 'Abducteurs',
  quads: 'Quadriceps',
  adductors: 'Adducteurs',
  hamstrings: 'Ischio-jambiers',
  calves: 'Mollets',
}

export const MUSCLE_LABELS_EN: Record<BodyMuscleId, string> = {
  neck: 'Neck',
  trapezius: 'Traps',
  shoulders: 'Shoulders',
  chest: 'Chest',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  abs: 'Abs',
  obliques: 'Obliques',
  upper_back: 'Upper Back',
  lats: 'Lats',
  lower_back: 'Lower Back',
  glutes: 'Glutes',
  abductors: 'Abductors',
  quads: 'Quads',
  adductors: 'Adductors',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
}

const CANONICAL_EXERCISES: ExerciseDefinition[] = [
  // Pectoraux / Push
  {
    id: 'bench-press',
    name: 'Développé couché barre',
    nameFr: 'Développé couché barre',
    nameEn: 'Bench Press',
    category: 'barbell',
    pattern: 'push',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'],
    isCompound: true,
    bodyweightStandards: {
      beginner: 0.65,
      intermediate: 1.0,
      advanced: 1.4,
      elite: 1.8,
    },
  },
  {
    id: 'incline-db-press',
    name: 'Développé incliné haltères',
    nameFr: 'Développé incliné haltères',
    nameEn: 'Incline Dumbbell Press',
    category: 'dumbbell',
    pattern: 'push',
    primaryMuscles: ['chest', 'shoulders'],
    secondaryMuscles: ['triceps'],
    isCompound: true,
  },
  {
    id: 'incline-machine-press',
    name: 'Développé incliné machine',
    nameFr: 'Développé incliné machine',
    nameEn: 'Incline Machine Chest Press',
    category: 'machine',
    pattern: 'push',
    primaryMuscles: ['chest', 'shoulders'],
    secondaryMuscles: ['triceps'],
    isCompound: true,
  },
  {
    id: 'machine-chest-fly',
    name: 'Écartés machine (Pec Deck)',
    nameFr: 'Écartés machine (Pec Deck)',
    nameEn: 'Machine Chest Fly',
    category: 'machine',
    pattern: 'push',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['shoulders'],
  },
  {
    id: 'cable-fly',
    name: 'Écartés poulie vis-à-vis',
    nameFr: 'Écartés poulie vis-à-vis',
    nameEn: 'Standing Cable Chest Fly',
    category: 'cable',
    pattern: 'push',
    primaryMuscles: ['chest'],
    secondaryMuscles: ['shoulders'],
  },
  {
    id: 'weighted-dips',
    name: 'Dips lestés',
    nameFr: 'Dips lestés',
    nameEn: 'Bar Dip',
    category: 'bodyweight',
    pattern: 'push',
    primaryMuscles: ['triceps', 'chest'],
    secondaryMuscles: ['shoulders'],
    isCompound: true,
  },

  // Épaules
  {
    id: 'ohp-barbell',
    name: 'Développé militaire barre',
    nameFr: 'Développé militaire barre',
    nameEn: 'Overhead Press',
    category: 'barbell',
    pattern: 'push',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps', 'trapezius'],
    isCompound: true,
    bodyweightStandards: {
      beginner: 0.45,
      intermediate: 0.7,
      advanced: 0.95,
      elite: 1.25,
    },
  },
  {
    id: 'db-shoulder-press',
    name: 'Développé militaire haltères',
    nameFr: 'Développé militaire haltères',
    nameEn: 'Dumbbell Shoulder Press',
    category: 'dumbbell',
    pattern: 'push',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps', 'trapezius'],
    isCompound: true,
  },
  {
    id: 'cable-lateral-raise',
    name: 'Élévations latérales poulie',
    nameFr: 'Élévations latérales poulie',
    nameEn: 'Cable Lateral Raise',
    category: 'cable',
    pattern: 'push',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['trapezius'],
  },
  {
    id: 'cable-front-raise',
    name: 'Élévations frontales poulie',
    nameFr: 'Élévations frontales poulie',
    nameEn: 'Cable Front Raise',
    category: 'cable',
    pattern: 'push',
    primaryMuscles: ['shoulders'],
    secondaryMuscles: ['chest'],
  },
  {
    id: 'reverse-cable-fly',
    name: 'Oiseau poulie',
    nameFr: 'Oiseau poulie',
    nameEn: 'Reverse Cable Flyes',
    category: 'cable',
    pattern: 'pull',
    primaryMuscles: ['shoulders', 'upper_back'],
    secondaryMuscles: ['trapezius'],
  },

  // Dos / Pull
  {
    id: 'lat-pulldown',
    name: 'Tirage vertical (Lat Pulldown)',
    nameFr: 'Tirage vertical (Lat Pulldown)',
    nameEn: 'Lat Pulldown',
    category: 'cable',
    pattern: 'pull',
    primaryMuscles: ['lats'],
    secondaryMuscles: ['biceps', 'forearms', 'upper_back'],
    isCompound: true,
  },
  {
    id: 'weighted-pullups',
    name: 'Tractions lestées',
    nameFr: 'Tractions lestées',
    nameEn: 'Pull-Up',
    category: 'bodyweight',
    pattern: 'pull',
    primaryMuscles: ['lats'],
    secondaryMuscles: ['biceps', 'forearms', 'upper_back'],
    isCompound: true,
  },
  {
    id: 'barbell-row',
    name: 'Rowing barre buste penché',
    nameFr: 'Rowing barre buste penché',
    nameEn: 'Barbell Row',
    category: 'barbell',
    pattern: 'pull',
    primaryMuscles: ['upper_back', 'lats', 'trapezius'],
    secondaryMuscles: ['biceps', 'shoulders', 'lower_back'],
    isCompound: true,
    bodyweightStandards: {
      beginner: 0.6,
      intermediate: 0.95,
      advanced: 1.3,
      elite: 1.65,
    },
  },
  {
    id: 'machine-pullover',
    name: 'Pull-over machine',
    nameFr: 'Pull-over machine',
    nameEn: 'Machine Pullover',
    category: 'machine',
    pattern: 'pull',
    primaryMuscles: ['lats'],
    secondaryMuscles: ['triceps', 'chest'],
  },
  {
    id: 'seated-cable-row',
    name: 'Tirage horizontal poulie basse',
    nameFr: 'Tirage horizontal poulie basse',
    nameEn: 'Seated Cable Row',
    category: 'cable',
    pattern: 'pull',
    primaryMuscles: ['upper_back', 'lats'],
    secondaryMuscles: ['biceps', 'forearms', 'trapezius'],
    isCompound: true,
  },
  {
    id: 'face-pull',
    name: 'Face Pull poulie haute',
    nameFr: 'Face Pull poulie haute',
    nameEn: 'Face Pull',
    category: 'cable',
    pattern: 'pull',
    primaryMuscles: ['upper_back', 'shoulders'],
    secondaryMuscles: ['trapezius'],
  },

  // Bras (Biceps / Triceps / Avant-bras)
  {
    id: 'incline-db-curl',
    name: 'Curl incliné haltères',
    nameFr: 'Curl incliné haltères',
    nameEn: 'Incline Dumbbell Curl',
    category: 'dumbbell',
    pattern: 'pull',
    primaryMuscles: ['biceps'],
    secondaryMuscles: ['forearms'],
  },
  {
    id: 'ez-bar-curl',
    name: 'Curl barre EZ',
    nameFr: 'Curl barre EZ',
    nameEn: 'EZ Bar Curl',
    category: 'barbell',
    pattern: 'pull',
    primaryMuscles: ['biceps'],
    secondaryMuscles: ['forearms'],
  },
  {
    id: 'hammer-curl',
    name: 'Curl marteau haltères',
    nameFr: 'Curl marteau haltères',
    nameEn: 'Hammer Curl',
    category: 'dumbbell',
    pattern: 'pull',
    primaryMuscles: ['biceps', 'forearms'],
    secondaryMuscles: [],
  },
  {
    id: 'triceps-rope-pushdown',
    name: 'Extensions triceps corde',
    nameFr: 'Extensions triceps corde',
    nameEn: 'Tricep Pushdown With Rope',
    category: 'cable',
    pattern: 'push',
    primaryMuscles: ['triceps'],
    secondaryMuscles: [],
  },
  {
    id: 'triceps-bar-pushdown',
    name: 'Extensions triceps barre',
    nameFr: 'Extensions triceps barre',
    nameEn: 'Tricep Pushdown With Bar',
    category: 'cable',
    pattern: 'push',
    primaryMuscles: ['triceps'],
    secondaryMuscles: [],
  },
  {
    id: 'skull-crusher',
    name: 'Barre au front (Skull Crusher)',
    nameFr: 'Barre au front (Skull Crusher)',
    nameEn: 'Barbell Lying Triceps Extension',
    category: 'barbell',
    pattern: 'push',
    primaryMuscles: ['triceps'],
    secondaryMuscles: ['forearms'],
  },

  // Jambes & Fessiers
  {
    id: 'barbell-squat',
    name: 'Squat barre',
    nameFr: 'Squat barre',
    nameEn: 'Squat',
    category: 'barbell',
    pattern: 'legs',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['hamstrings', 'lower_back', 'abs'],
    isCompound: true,
    bodyweightStandards: {
      beginner: 0.85,
      intermediate: 1.35,
      advanced: 1.85,
      elite: 2.35,
    },
  },
  {
    id: 'leg-press',
    name: 'Presse à cuisses inclinée',
    nameFr: 'Presse à cuisses inclinée',
    nameEn: 'Leg Press',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['adductors'],
    isCompound: true,
  },
  {
    id: 'leg-extension',
    name: 'Leg extension',
    nameFr: 'Leg extension',
    nameEn: 'Leg Extension',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['quads'],
    secondaryMuscles: [],
  },
  {
    id: 'seated-leg-curl',
    name: 'Leg curl assis',
    nameFr: 'Leg curl assis',
    nameEn: 'Seated Leg Curl',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['hamstrings'],
    secondaryMuscles: ['calves'],
  },
  {
    id: 'lying-leg-curl',
    name: 'Leg curl allongé',
    nameFr: 'Leg curl allongé',
    nameEn: 'Lying Leg Curl',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['hamstrings'],
    secondaryMuscles: ['calves'],
  },
  {
    id: 'smith-rdl',
    name: 'Soulevé de terre roumain Smith',
    nameFr: 'Soulevé de terre roumain Smith',
    nameEn: 'Smith Machine Romanian Deadlift',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['hamstrings', 'glutes'],
    secondaryMuscles: ['lower_back', 'forearms', 'trapezius'],
    isCompound: true,
  },
  {
    id: 'deadlift',
    name: 'Soulevé de terre barre',
    nameFr: 'Soulevé de terre barre',
    nameEn: 'Deadlift',
    category: 'barbell',
    pattern: 'legs',
    primaryMuscles: ['hamstrings', 'glutes', 'lower_back'],
    secondaryMuscles: ['upper_back', 'trapezius', 'forearms', 'quads'],
    isCompound: true,
    bodyweightStandards: {
      beginner: 1.0,
      intermediate: 1.6,
      advanced: 2.2,
      elite: 2.75,
    },
  },
  {
    id: 'hip-thrust-machine',
    name: 'Hip Thrust machine',
    nameFr: 'Hip Thrust machine',
    nameEn: 'Hip Thrust Machine',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['glutes'],
    secondaryMuscles: ['hamstrings', 'quads'],
    isCompound: true,
  },
  {
    id: 'hip-adduction',
    name: 'Adducteurs machine',
    nameFr: 'Adducteurs machine',
    nameEn: 'Hip Adduction Machine',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['adductors'],
    secondaryMuscles: [],
  },
  {
    id: 'hip-abduction',
    name: 'Abducteurs machine',
    nameFr: 'Abducteurs machine',
    nameEn: 'Hip Abduction Machine',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['abductors', 'glutes'],
    secondaryMuscles: [],
  },
  {
    id: 'standing-calf-raise',
    name: 'Mollets debout machine',
    nameFr: 'Mollets debout machine',
    nameEn: 'Standing Calf Raise',
    category: 'machine',
    pattern: 'legs',
    primaryMuscles: ['calves'],
    secondaryMuscles: [],
  },

  // Tronc / Abdos
  {
    id: 'cable-crunch',
    name: 'Crunch poulie haute',
    nameFr: 'Crunch poulie haute',
    nameEn: 'Cable Crunch',
    category: 'cable',
    pattern: 'core',
    primaryMuscles: ['abs'],
    secondaryMuscles: ['obliques'],
  },
  {
    id: 'hanging-leg-raise',
    name: 'Relevés de jambes suspendu',
    nameFr: 'Relevés de jambes suspendu',
    nameEn: 'Hanging Leg Raise',
    category: 'bodyweight',
    pattern: 'core',
    primaryMuscles: ['abs'],
    secondaryMuscles: ['obliques', 'forearms'],
  },
]

export const EXERCISE_CATALOG: ExerciseDefinition[] = [
  ...CANONICAL_EXERCISES,
  ...STRENGTHLOG_EXTENDED_EXERCISES,
]

let activeCatalogLanguage: AppLanguage = 'fr'

/** Localized copies, one per exercise: the same object each time keeps the search index useful. */
const localizedCopies = new WeakMap<ExerciseDefinition, ExerciseDefinition>()

function resolveLocalizedExercise(ex: ExerciseDefinition): ExerciseDefinition {
  const localizedName =
    activeCatalogLanguage === 'en'
      ? (ex.nameEn ?? ex.name)
      : (ex.nameFr ?? ex.name)
  if (localizedName === ex.name) return ex
  const known = localizedCopies.get(ex)
  if (known?.name === localizedName) return known
  const copy = { ...ex, name: localizedName }
  localizedCopies.set(ex, copy)
  return copy
}

const BASE_EXERCISE_BY_ID = new Map<string, ExerciseDefinition>(
  EXERCISE_CATALOG.map((ex) => [ex.id, ex]),
)

let customExercisesRegistry: ExerciseDefinition[] = []
let customExerciseById = new Map<string, ExerciseDefinition>()

export function syncCatalogLanguage(lang: AppLanguage) {
  activeCatalogLanguage = lang === 'en' ? 'en' : 'fr'
}

export function getCatalogLanguage(): AppLanguage {
  return activeCatalogLanguage
}

export function getMuscleLabel(
  muscle: BodyMuscleId,
  lang: AppLanguage = activeCatalogLanguage,
): string {
  return lang === 'en' ? MUSCLE_LABELS_EN[muscle] : MUSCLE_LABELS_FR[muscle]
}

export function syncCustomExercisesRegistry(
  customExercises: ExerciseDefinition[],
) {
  if (customExercises === customExercisesRegistry) return // called on every render
  customExercisesRegistry = customExercises
  customExerciseById = new Map(customExercises.map((ex) => [ex.id, ex]))
}

export function getAllExercises(includeArchived = false): ExerciseDefinition[] {
  const merged = [...EXERCISE_CATALOG, ...customExercisesRegistry]
  const visible = includeArchived ? merged : merged.filter((e) => !e.archived)
  return visible.map(resolveLocalizedExercise)
}

export function getExerciseById(id: string): ExerciseDefinition | undefined {
  const found = customExerciseById.get(id) ?? BASE_EXERCISE_BY_ID.get(id)
  return found ? resolveLocalizedExercise(found) : undefined
}

const CATEGORY_SEARCH_TERMS: Record<ExerciseDefinition['category'], string> = {
  barbell: 'barbell barre',
  dumbbell: 'dumbbell dumbbells halteres haltere',
  machine: 'machine',
  cable: 'cable cables poulie',
  bodyweight: 'bodyweight poids du corps',
}

/** Lowercase + strip accents so "developpe couche" matches "Développé couché". */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

const exerciseSearchIndex = new WeakMap<ExerciseDefinition, string>()

function getExerciseSearchText(ex: ExerciseDefinition): string {
  const cached = exerciseSearchIndex.get(ex)
  if (cached !== undefined) return cached
  const text = normalizeSearchText(
    [
      ex.name,
      ex.nameEn ?? '',
      ex.nameFr ?? '',
      CATEGORY_SEARCH_TERMS[ex.category] ?? '',
      ...ex.primaryMuscles.map((m) => `${MUSCLE_LABELS_FR[m]} ${MUSCLE_LABELS_EN[m]}`),
    ].join(' '),
  )
  exerciseSearchIndex.set(ex, text)
  return text
}

/**
 * Recherche bilingue, insensible aux accents et à l'ordre des mots :
 * chaque mot de la requête doit apparaître dans le nom FR/EN, l'équipement
 * ou les groupes musculaires (ex. "barbell bench press", "couche halteres").
 */
export function matchesExerciseQuery(
  ex: ExerciseDefinition,
  rawQuery: string,
): boolean {
  const tokens = normalizeSearchText(rawQuery).split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true
  const haystack = getExerciseSearchText(ex)
  return tokens.every((token) => haystack.includes(token))
}
