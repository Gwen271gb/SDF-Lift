import { calendarDaysBetween, shiftLocalIsoByDays, toLocalIso } from '@/lib/clock'
import type {
  BodyweightEntry,
  LoggedWorkout,
  PinnedGraphConfig,
  WorkoutColorToken,
  WorkoutTemplate,
} from '@/types/workout'

export interface ProgramSummary {
  id: string
  name: string
  frequency: string
  frequencyEn: string
  description: string
  descriptionEn: string
  weeksCount: number
  sessionsCount: number
  color: string
  colorId: WorkoutColorToken
  templateIds: string[]
}

/**
 * Date d'ancrage des données de démo figées ci-dessous (dim. 29 nov. 2026).
 * L'app n'utilise plus cette date comme "aujourd'hui" : `buildDemoDataset`
 * décale toute la démo pour qu'elle se termine la veille de la vraie date.
 */
export const APP_REFERENCE_NOW = new Date('2026-11-29T12:00:00')

/** Démo recalée sur `now` (mêmes heures, jours décalés) pour paraître "vivante". */
export function buildDemoDataset(now: Date = new Date()): {
  templates: WorkoutTemplate[]
  logs: LoggedWorkout[]
  bodyweightLog: BodyweightEntry[]
} {
  const offsetDays = calendarDaysBetween(APP_REFERENCE_NOW, now)
  const DEMO_WEIGHTS = [79.4, 79.1, 78.8, 78.9, 78.4, 78.2, 78.3, 78]
  const bodyweightLog: BodyweightEntry[] = DEMO_WEIGHTS.map((kg, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    d.setDate(d.getDate() - (DEMO_WEIGHTS.length - 1 - i) * 7)
    return { date: toLocalIso(d).slice(0, 10), kg }
  })
  return {
    bodyweightLog,
    templates: INITIAL_WORKOUT_TEMPLATES.map((tpl) => ({
      ...tpl,
      lastDoneAt: tpl.lastDoneAt
        ? shiftLocalIsoByDays(tpl.lastDoneAt, offsetDays)
        : undefined,
    })),
    logs: INITIAL_LOGGED_WORKOUTS.map((log) => ({
      ...log,
      startedAt: shiftLocalIsoByDays(log.startedAt, offsetDays),
    })),
  }
}

export const QUICK_PROGRAMS: ProgramSummary[] = [
  {
    id: 'prog-fullbody',
    name: 'Full Body Essentiel',
    frequency: '3 jours / sem',
    frequencyEn: '3 days / wk',
    description:
      'Équilibre complet poussée, tirage et jambes pour progresser 3 fois par semaine.',
    descriptionEn:
      'Balanced push, pull and legs routine for steady 3x/week progression.',
    weeksCount: 8,
    sessionsCount: 3,
    color: '#38bdf8',
    colorId: 'cyan',
    templateIds: ['tpl-push', 'tpl-pull', 'tpl-leg-ischio'],
  },
  {
    id: 'prog-upperlower',
    name: 'Upper / Lower Hypertrophie',
    frequency: '4 jours / sem',
    frequencyEn: '4 days / wk',
    description:
      'Split haut/bas optimisé pour le volume musculaire et la récupération.',
    descriptionEn:
      'High-volume upper/lower hypertrophy split balanced for recovery.',
    weeksCount: 8,
    sessionsCount: 4,
    color: '#fb923c',
    colorId: 'amber',
    templateIds: ['tpl-upper', 'tpl-leg-add', 'tpl-push', 'tpl-lower'],
  },
  {
    id: 'prog-ppl',
    name: 'Programme PPL',
    frequency: '6 jours / sem',
    frequencyEn: '6 days / wk',
    description:
      'Push, Pull, Legs haute fréquence pour maximiser surcharge progressive et densité.',
    descriptionEn:
      'High-frequency Push, Pull, Legs rotation for progressive overload.',
    weeksCount: 6,
    sessionsCount: 6,
    color: '#a78bfa',
    colorId: 'indigo',
    templateIds: ['tpl-push', 'tpl-pull', 'tpl-leg-add'],
  },
]

export const INITIAL_WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'tpl-leg-add',
    name: 'Legday of doom & despair (adducteurs)',
    colorId: 'cyan',
    favorite: true,
    exerciseIds: [
      'hip-adduction',
      'seated-leg-curl',
      'leg-extension',
      'smith-rdl',
      'hip-thrust-machine',
    ],
    targetSetsPerExercise: {
      'hip-adduction': 3,
      'seated-leg-curl': 3,
      'leg-extension': 3,
      'smith-rdl': 2,
      'hip-thrust-machine': 2,
    },
    lastDoneAt: '2026-11-28T17:30:00',
  },
  {
    id: 'tpl-upper',
    name: 'Upper V3 (machine pullover)',
    colorId: 'emerald',
    favorite: true,
    exerciseIds: [
      'lat-pulldown',
      'incline-machine-press',
      'machine-pullover',
      'machine-chest-fly',
      'triceps-rope-pushdown',
      'cable-lateral-raise',
      'cable-front-raise',
      'triceps-bar-pushdown',
    ],
    targetSetsPerExercise: {
      'lat-pulldown': 3,
      'incline-machine-press': 3,
      'machine-pullover': 2,
      'machine-chest-fly': 2,
      'triceps-rope-pushdown': 2,
      'cable-lateral-raise': 2,
      'cable-front-raise': 2,
      'triceps-bar-pushdown': 2,
    },
    lastDoneAt: '2026-11-27T18:10:00',
  },
  {
    id: 'tpl-pull',
    name: 'Pull (V3) lat pull-over',
    colorId: 'amber',
    favorite: true,
    exerciseIds: [
      'weighted-pullups',
      'barbell-row',
      'machine-pullover',
      'reverse-cable-fly',
      'incline-db-curl',
      'hammer-curl',
    ],
    targetSetsPerExercise: {
      'weighted-pullups': 3,
      'barbell-row': 3,
      'machine-pullover': 3,
      'reverse-cable-fly': 3,
      'incline-db-curl': 2,
      'hammer-curl': 2,
    },
    lastDoneAt: '2026-11-25T18:00:00',
  },
  {
    id: 'tpl-push',
    name: 'Push V3',
    colorId: 'rose',
    favorite: true,
    exerciseIds: [
      'bench-press',
      'incline-db-press',
      'cable-fly',
      'weighted-dips',
      'cable-lateral-raise',
      'triceps-rope-pushdown',
    ],
    targetSetsPerExercise: {
      'bench-press': 4,
      'incline-db-press': 3,
      'cable-fly': 2,
      'weighted-dips': 3,
      'cable-lateral-raise': 2,
      'triceps-rope-pushdown': 2,
    },
    lastDoneAt: '2026-11-23T18:15:00',
  },
  {
    id: 'tpl-leg-ischio',
    name: 'Legday V2 (ischios)',
    colorId: 'cyan',
    favorite: true,
    exerciseIds: [
      'barbell-squat',
      'smith-rdl',
      'lying-leg-curl',
      'hip-thrust-machine',
      'standing-calf-raise',
    ],
    targetSetsPerExercise: {
      'barbell-squat': 3,
      'smith-rdl': 3,
      'lying-leg-curl': 3,
      'hip-thrust-machine': 3,
      'standing-calf-raise': 3,
    },
    lastDoneAt: '2026-11-21T11:15:00',
  },
  {
    id: 'tpl-lower',
    name: 'Lower V2',
    colorId: 'cyan',
    favorite: true,
    exerciseIds: [
      'barbell-squat',
      'leg-press',
      'lying-leg-curl',
      'hip-abduction',
      'standing-calf-raise',
    ],
    targetSetsPerExercise: {
      'barbell-squat': 4,
      'leg-press': 3,
      'lying-leg-curl': 3,
      'hip-abduction': 2,
      'standing-calf-raise': 2,
    },
    lastDoneAt: '2026-10-31T10:45:00',
  },
]

function makeSets(
  prefix: string,
  specs: Array<[number, number, number?]>,
) {
  return specs.map(([reps, weightKg, rpe], idx) => ({
    id: `${prefix}-s${idx + 1}`,
    reps,
    weightKg,
    rpe,
  }))
}

/**
 * Historique réaliste sur ~90 jours (Septembre -> Novembre 2026)
 * avec progression graduelle des charges pour alimenter toutes les vues Stats & Logs.
 */
export const INITIAL_LOGGED_WORKOUTS: LoggedWorkout[] = [
  // ===== SEMAINE DU 23–29 NOVEMBRE 2026 =====
  {
    id: 'log-2026-11-28',
    templateId: 'tpl-leg-add',
    title: 'Legday of doom & despair (adducteurs)',
    colorId: 'cyan',
    startedAt: '2026-11-28T17:15:00',
    durationMinutes: 82,
    kcal: 403,
    entries: [
      {
        exerciseId: 'hip-adduction',
        sets: makeSets('l28-add', [
          [12, 85, 8],
          [10, 93, 9.5],
          [10, 90, 9],
        ]),
      },
      {
        exerciseId: 'seated-leg-curl',
        sets: makeSets('l28-lc', [
          [12, 72.5, 8],
          [10, 77.5, 9],
          [10, 77.5, 9],
        ]),
      },
      {
        exerciseId: 'leg-extension',
        sets: makeSets('l28-le', [
          [12, 85, 8],
          [12, 90, 9],
          [10, 95, 9.5],
        ]),
      },
      {
        exerciseId: 'smith-rdl',
        sets: makeSets('l28-rdl', [
          [10, 100, 8],
          [10, 110, 9],
        ]),
      },
      {
        exerciseId: 'hip-thrust-machine',
        sets: makeSets('l28-ht', [
          [12, 120, 9],
          [12, 120, 9.5],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-27',
    templateId: 'tpl-upper',
    title: 'Upper V3 (machine pullover)',
    colorId: 'emerald',
    startedAt: '2026-11-27T18:00:00',
    durationMinutes: 88,
    kcal: 430,
    entries: [
      {
        exerciseId: 'lat-pulldown',
        sets: makeSets('l27-lp', [
          [12, 75, 8],
          [10, 82.5, 9],
          [10, 82.5, 9],
        ]),
      },
      {
        exerciseId: 'incline-machine-press',
        sets: makeSets('l27-imp', [
          [10, 85, 8.5],
          [10, 90, 9],
          [9, 90, 9.5],
        ]),
      },
      {
        exerciseId: 'machine-pullover',
        sets: makeSets('l27-mp', [
          [12, 65, 8],
          [12, 70, 9],
        ]),
      },
      {
        exerciseId: 'machine-chest-fly',
        sets: makeSets('l27-mcf', [
          [14, 60, 8.5],
          [12, 65, 9],
        ]),
      },
      {
        exerciseId: 'triceps-rope-pushdown',
        sets: makeSets('l27-trp', [
          [14, 32.5, 8],
          [12, 35, 9],
        ]),
      },
      {
        exerciseId: 'cable-lateral-raise',
        sets: makeSets('l27-clr', [
          [15, 12.5, 8.5],
          [14, 12.5, 9],
        ]),
      },
      {
        exerciseId: 'cable-front-raise',
        sets: makeSets('l27-cfr', [
          [14, 12.5, 8],
          [12, 15, 9],
        ]),
      },
      {
        exerciseId: 'triceps-bar-pushdown',
        sets: makeSets('l27-tbp', [
          [12, 40, 8.5],
          [11, 42.5, 9.5],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-25',
    templateId: 'tpl-pull',
    title: 'Pull (V3) lat pull-over',
    colorId: 'amber',
    startedAt: '2026-11-25T18:10:00',
    durationMinutes: 84,
    kcal: 410,
    entries: [
      {
        exerciseId: 'weighted-pullups',
        sets: makeSets('l25-wu', [
          [8, 85, 8.5],
          [8, 85, 9],
          [7, 85, 9.5],
        ]),
      },
      {
        exerciseId: 'barbell-row',
        sets: makeSets('l25-br', [
          [10, 80, 8],
          [9, 85, 9],
          [9, 85, 9],
        ]),
      },
      {
        exerciseId: 'machine-pullover',
        sets: makeSets('l25-mp', [
          [12, 67.5, 8.5],
          [12, 70, 9],
          [10, 72.5, 9.5],
        ]),
      },
      {
        exerciseId: 'reverse-cable-fly',
        sets: makeSets('l25-rcf', [
          [15, 12.5, 8],
          [14, 15, 9],
          [14, 15, 9],
        ]),
      },
      {
        exerciseId: 'incline-db-curl',
        sets: makeSets('l25-idc', [
          [12, 16, 8.5],
          [10, 18, 9.5],
        ]),
      },
      {
        exerciseId: 'hammer-curl',
        sets: makeSets('l25-hc', [
          [12, 18, 8.5],
          [12, 18, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-23',
    templateId: 'tpl-push',
    title: 'Push V3',
    colorId: 'rose',
    startedAt: '2026-11-23T18:05:00',
    durationMinutes: 79,
    kcal: 385,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: makeSets('l23-bp', [
          [8, 92.5, 8],
          [6, 100, 9],
          [6, 100, 9.5],
          [8, 90, 9],
        ]),
      },
      {
        exerciseId: 'incline-db-press',
        sets: makeSets('l23-idp', [
          [10, 34, 8.5],
          [9, 36, 9],
          [9, 36, 9.5],
        ]),
      },
      {
        exerciseId: 'cable-fly',
        sets: makeSets('l23-cf', [
          [14, 22.5, 8],
          [12, 25, 9],
        ]),
      },
      {
        exerciseId: 'weighted-dips',
        sets: makeSets('l23-wd', [
          [10, 88, 8.5],
          [10, 90, 9],
          [9, 90, 9.5],
        ]),
      },
      {
        exerciseId: 'cable-lateral-raise',
        sets: makeSets('l23-clr', [
          [15, 12.5, 8.5],
          [15, 12.5, 9],
        ]),
      },
      {
        exerciseId: 'triceps-rope-pushdown',
        sets: makeSets('l23-trp', [
          [12, 35, 8.5],
          [12, 35, 9],
        ]),
      },
    ],
  },

  // ===== SEMAINE DU 16–22 NOVEMBRE 2026 =====
  {
    id: 'log-2026-11-21',
    templateId: 'tpl-leg-ischio',
    title: 'Legday V2 (ischios)',
    colorId: 'cyan',
    startedAt: '2026-11-21T11:00:00',
    durationMinutes: 86,
    kcal: 425,
    entries: [
      {
        exerciseId: 'barbell-squat',
        sets: makeSets('l21-sq', [
          [8, 105, 8],
          [6, 115, 9],
          [6, 115, 9.5],
        ]),
      },
      {
        exerciseId: 'smith-rdl',
        sets: makeSets('l21-rdl', [
          [10, 100, 8],
          [10, 107.5, 9],
          [9, 107.5, 9],
        ]),
      },
      {
        exerciseId: 'lying-leg-curl',
        sets: makeSets('l21-llc', [
          [12, 60, 8.5],
          [11, 65, 9],
          [10, 65, 9.5],
        ]),
      },
      {
        exerciseId: 'hip-thrust-machine',
        sets: makeSets('l21-ht', [
          [12, 115, 8.5],
          [12, 117.5, 9],
          [10, 117.5, 9],
        ]),
      },
      {
        exerciseId: 'standing-calf-raise',
        sets: makeSets('l21-calf', [
          [15, 75, 8],
          [15, 80, 9],
          [14, 80, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-19',
    templateId: 'tpl-upper',
    title: 'Upper V3 (machine pullover)',
    colorId: 'emerald',
    startedAt: '2026-11-19T18:20:00',
    durationMinutes: 80,
    kcal: 392,
    entries: [
      {
        exerciseId: 'lat-pulldown',
        sets: makeSets('l19-lp', [
          [12, 75, 8],
          [10, 80, 9],
          [10, 80, 9],
        ]),
      },
      {
        exerciseId: 'incline-machine-press',
        sets: makeSets('l19-imp', [
          [10, 82.5, 8],
          [10, 87.5, 9],
          [10, 87.5, 9],
        ]),
      },
      {
        exerciseId: 'machine-pullover',
        sets: makeSets('l19-mp', [
          [12, 65, 8],
          [12, 67.5, 9],
        ]),
      },
      {
        exerciseId: 'cable-lateral-raise',
        sets: makeSets('l19-clr', [
          [15, 12.5, 8.5],
          [14, 12.5, 9],
        ]),
      },
      {
        exerciseId: 'cable-crunch',
        sets: makeSets('l19-cc', [
          [15, 45, 8.5],
          [15, 47.5, 9],
          [14, 47.5, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-17',
    templateId: 'tpl-pull',
    title: 'Pull (V3) lat pull-over',
    colorId: 'amber',
    startedAt: '2026-11-17T18:15:00',
    durationMinutes: 81,
    kcal: 395,
    entries: [
      {
        exerciseId: 'weighted-pullups',
        sets: makeSets('l17-wu', [
          [8, 82.5, 8],
          [8, 82.5, 9],
          [7, 82.5, 9],
        ]),
      },
      {
        exerciseId: 'barbell-row',
        sets: makeSets('l17-br', [
          [10, 80, 8.5],
          [10, 82.5, 9],
          [9, 82.5, 9],
        ]),
      },
      {
        exerciseId: 'seated-cable-row',
        sets: makeSets('l17-scr', [
          [12, 72.5, 8.5],
          [12, 75, 9],
        ]),
      },
      {
        exerciseId: 'incline-db-curl',
        sets: makeSets('l17-idc', [
          [12, 16, 8.5],
          [11, 16, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-16',
    templateId: 'tpl-push',
    title: 'Push V3',
    colorId: 'rose',
    startedAt: '2026-11-16T18:00:00',
    durationMinutes: 78,
    kcal: 380,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: makeSets('l16-bp', [
          [8, 90, 8],
          [6, 97.5, 9],
          [6, 97.5, 9],
          [7, 92.5, 9],
        ]),
      },
      {
        exerciseId: 'ohp-barbell',
        sets: makeSets('l16-ohp', [
          [8, 55, 8],
          [6, 60, 9],
          [6, 60, 9],
        ]),
      },
      {
        exerciseId: 'incline-db-press',
        sets: makeSets('l16-idp', [
          [10, 34, 8.5],
          [9, 34, 9],
        ]),
      },
      {
        exerciseId: 'triceps-rope-pushdown',
        sets: makeSets('l16-trp', [
          [14, 32.5, 8.5],
          [12, 35, 9],
        ]),
      },
    ],
  },

  // ===== SEMAINE DU 9–15 NOVEMBRE 2026 =====
  {
    id: 'log-2026-11-14',
    templateId: 'tpl-leg-add',
    title: 'Legday of doom & despair (adducteurs)',
    colorId: 'cyan',
    startedAt: '2026-11-14T10:30:00',
    durationMinutes: 85,
    kcal: 415,
    entries: [
      {
        exerciseId: 'hip-adduction',
        sets: makeSets('l14-add', [
          [12, 82.5, 8],
          [12, 87.5, 9],
          [10, 90, 9],
        ]),
      },
      {
        exerciseId: 'leg-press',
        sets: makeSets('l14-lp', [
          [12, 180, 8],
          [10, 200, 9],
          [10, 200, 9.5],
        ]),
      },
      {
        exerciseId: 'seated-leg-curl',
        sets: makeSets('l14-lc', [
          [12, 70, 8],
          [12, 75, 9],
        ]),
      },
      {
        exerciseId: 'hip-thrust-machine',
        sets: makeSets('l14-ht', [
          [12, 112.5, 8.5],
          [12, 115, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-12',
    templateId: 'tpl-upper',
    title: 'Upper V3 (machine pullover)',
    colorId: 'emerald',
    startedAt: '2026-11-12T18:30:00',
    durationMinutes: 82,
    kcal: 398,
    entries: [
      {
        exerciseId: 'lat-pulldown',
        sets: makeSets('l12-lp', [
          [12, 72.5, 8],
          [10, 77.5, 8.5],
          [10, 77.5, 9],
        ]),
      },
      {
        exerciseId: 'incline-machine-press',
        sets: makeSets('l12-imp', [
          [10, 82.5, 8],
          [10, 85, 8.5],
          [9, 85, 9],
        ]),
      },
      {
        exerciseId: 'db-shoulder-press',
        sets: makeSets('l12-dsp', [
          [10, 26, 8.5],
          [10, 28, 9],
        ]),
      },
      {
        exerciseId: 'triceps-bar-pushdown',
        sets: makeSets('l12-tbp', [
          [12, 37.5, 8.5],
          [12, 40, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-10',
    templateId: 'tpl-pull',
    title: 'Pull (V3) lat pull-over',
    colorId: 'amber',
    startedAt: '2026-11-10T18:10:00',
    durationMinutes: 77,
    kcal: 375,
    entries: [
      {
        exerciseId: 'deadlift',
        sets: makeSets('l10-dl', [
          [5, 130, 8],
          [5, 140, 9],
          [4, 145, 9.5],
        ]),
      },
      {
        exerciseId: 'barbell-row',
        sets: makeSets('l10-br', [
          [10, 77.5, 8],
          [10, 80, 9],
        ]),
      },
      {
        exerciseId: 'ez-bar-curl',
        sets: makeSets('l10-ez', [
          [12, 35, 8.5],
          [10, 37.5, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-09',
    templateId: 'tpl-push',
    title: 'Push V3',
    colorId: 'rose',
    startedAt: '2026-11-09T18:00:00',
    durationMinutes: 75,
    kcal: 365,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: makeSets('l09-bp', [
          [8, 90, 8],
          [5, 97.5, 9],
          [5, 97.5, 9.5],
        ]),
      },
      {
        exerciseId: 'weighted-dips',
        sets: makeSets('l09-wd', [
          [10, 85, 8],
          [10, 87.5, 9],
        ]),
      },
      {
        exerciseId: 'cable-fly',
        sets: makeSets('l09-cf', [
          [14, 22.5, 8.5],
          [12, 22.5, 9],
        ]),
      },
    ],
  },

  // ===== SEMAINE DU 2–8 NOVEMBRE 2026 =====
  {
    id: 'log-2026-11-07',
    templateId: 'tpl-leg-ischio',
    title: 'Legday V2 (ischios)',
    colorId: 'cyan',
    startedAt: '2026-11-07T11:10:00',
    durationMinutes: 84,
    kcal: 410,
    entries: [
      {
        exerciseId: 'barbell-squat',
        sets: makeSets('l07-sq', [
          [8, 102.5, 8],
          [6, 112.5, 9],
          [6, 112.5, 9],
        ]),
      },
      {
        exerciseId: 'smith-rdl',
        sets: makeSets('l07-rdl', [
          [10, 97.5, 8.5],
          [10, 105, 9],
        ]),
      },
      {
        exerciseId: 'leg-extension',
        sets: makeSets('l07-le', [
          [12, 82.5, 8.5],
          [12, 87.5, 9],
        ]),
      },
      {
        exerciseId: 'hanging-leg-raise',
        sets: makeSets('l07-hlr', [
          [14, 75, 8],
          [12, 75, 8.5],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-05',
    templateId: 'tpl-upper',
    title: 'Upper V3 (machine pullover)',
    colorId: 'emerald',
    startedAt: '2026-11-05T18:20:00',
    durationMinutes: 79,
    kcal: 382,
    entries: [
      {
        exerciseId: 'lat-pulldown',
        sets: makeSets('l05-lp', [
          [12, 72.5, 8],
          [11, 75, 9],
        ]),
      },
      {
        exerciseId: 'incline-machine-press',
        sets: makeSets('l05-imp', [
          [10, 80, 8],
          [10, 85, 9],
        ]),
      },
      {
        exerciseId: 'face-pull',
        sets: makeSets('l05-fp', [
          [15, 25, 8],
          [15, 27.5, 8.5],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-11-02',
    templateId: 'tpl-push',
    title: 'Push V3',
    colorId: 'rose',
    startedAt: '2026-11-02T18:05:00',
    durationMinutes: 76,
    kcal: 370,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: makeSets('l02-bp', [
          [8, 87.5, 8],
          [6, 95, 9],
          [6, 95, 9],
        ]),
      },
      {
        exerciseId: 'ohp-barbell',
        sets: makeSets('l02-ohp', [
          [8, 52.5, 8],
          [7, 57.5, 9],
        ]),
      },
      {
        exerciseId: 'triceps-rope-pushdown',
        sets: makeSets('l02-trp', [
          [14, 30, 8],
          [12, 32.5, 9],
        ]),
      },
    ],
  },

  // ===== OCTOBRE 2026 =====
  {
    id: 'log-2026-10-31',
    templateId: 'tpl-lower',
    title: 'Lower V2',
    colorId: 'cyan',
    startedAt: '2026-10-31T10:45:00',
    durationMinutes: 83,
    kcal: 405,
    entries: [
      {
        exerciseId: 'barbell-squat',
        sets: makeSets('l1031-sq', [
          [8, 100, 8],
          [6, 110, 9],
          [6, 110, 9],
        ]),
      },
      {
        exerciseId: 'leg-press',
        sets: makeSets('l1031-lp', [
          [12, 175, 8],
          [12, 190, 9],
          [10, 190, 9],
        ]),
      },
      {
        exerciseId: 'lying-leg-curl',
        sets: makeSets('l1031-llc', [
          [12, 57.5, 8.5],
          [12, 60, 9],
        ]),
      },
      {
        exerciseId: 'standing-calf-raise',
        sets: makeSets('l1031-calf', [
          [15, 72.5, 8],
          [15, 75, 8.5],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-10-28',
    templateId: 'tpl-pull',
    title: 'Pull (V3) lat pull-over',
    colorId: 'amber',
    startedAt: '2026-10-28T18:10:00',
    durationMinutes: 78,
    kcal: 380,
    entries: [
      {
        exerciseId: 'deadlift',
        sets: makeSets('l1028-dl', [
          [5, 125, 8],
          [5, 135, 8.5],
          [5, 135, 9],
        ]),
      },
      {
        exerciseId: 'barbell-row',
        sets: makeSets('l1028-br', [
          [10, 75, 8],
          [10, 77.5, 9],
        ]),
      },
      {
        exerciseId: 'incline-db-curl',
        sets: makeSets('l1028-idc', [
          [12, 14, 8],
          [12, 16, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-10-25',
    templateId: 'tpl-push',
    title: 'Push V3',
    colorId: 'rose',
    startedAt: '2026-10-25T11:30:00',
    durationMinutes: 74,
    kcal: 360,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: makeSets('l1025-bp', [
          [8, 85, 8],
          [6, 92.5, 9],
          [6, 92.5, 9],
        ]),
      },
      {
        exerciseId: 'incline-db-press',
        sets: makeSets('l1025-idp', [
          [10, 32, 8],
          [10, 32, 9],
        ]),
      },
      {
        exerciseId: 'weighted-dips',
        sets: makeSets('l1025-wd', [
          [10, 82.5, 8],
          [10, 85, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-10-21',
    templateId: 'tpl-upper',
    title: 'Upper V3 (machine pullover)',
    colorId: 'emerald',
    startedAt: '2026-10-21T18:15:00',
    durationMinutes: 76,
    kcal: 372,
    entries: [
      {
        exerciseId: 'lat-pulldown',
        sets: makeSets('l1021-lp', [
          [12, 70, 8],
          [10, 75, 9],
        ]),
      },
      {
        exerciseId: 'incline-machine-press',
        sets: makeSets('l1021-imp', [
          [10, 77.5, 8],
          [10, 82.5, 9],
        ]),
      },
      {
        exerciseId: 'machine-pullover',
        sets: makeSets('l1021-mp', [
          [12, 62.5, 8.5],
          [12, 65, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-10-17',
    templateId: 'tpl-leg-ischio',
    title: 'Legday V2 (ischios)',
    colorId: 'cyan',
    startedAt: '2026-10-17T10:50:00',
    durationMinutes: 80,
    kcal: 390,
    entries: [
      {
        exerciseId: 'barbell-squat',
        sets: makeSets('l1017-sq', [
          [8, 97.5, 8],
          [6, 107.5, 9],
          [6, 107.5, 9],
        ]),
      },
      {
        exerciseId: 'smith-rdl',
        sets: makeSets('l1017-rdl', [
          [10, 92.5, 8],
          [10, 97.5, 8.5],
        ]),
      },
      {
        exerciseId: 'hip-thrust-machine',
        sets: makeSets('l1017-ht', [
          [12, 105, 8.5],
          [12, 110, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-10-12',
    templateId: 'tpl-push',
    title: 'Push V3',
    colorId: 'rose',
    startedAt: '2026-10-12T18:00:00',
    durationMinutes: 72,
    kcal: 350,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: makeSets('l1012-bp', [
          [8, 82.5, 8],
          [6, 90, 9],
          [6, 90, 9],
        ]),
      },
      {
        exerciseId: 'ohp-barbell',
        sets: makeSets('l1012-ohp', [
          [8, 50, 8],
          [8, 52.5, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-10-08',
    templateId: 'tpl-pull',
    title: 'Pull (V3) lat pull-over',
    colorId: 'amber',
    startedAt: '2026-10-08T18:20:00',
    durationMinutes: 75,
    kcal: 365,
    entries: [
      {
        exerciseId: 'weighted-pullups',
        sets: makeSets('l1008-wu', [
          [8, 80, 8],
          [8, 80, 8.5],
        ]),
      },
      {
        exerciseId: 'barbell-row',
        sets: makeSets('l1008-br', [
          [10, 72.5, 8],
          [10, 75, 8.5],
        ]),
      },
      {
        exerciseId: 'ez-bar-curl',
        sets: makeSets('l1008-ez', [
          [12, 32.5, 8],
          [10, 35, 9],
        ]),
      },
    ],
  },

  // ===== SEPTEMBRE 2026 =====
  {
    id: 'log-2026-09-26',
    templateId: 'tpl-leg-ischio',
    title: 'Legday V2 (ischios)',
    colorId: 'cyan',
    startedAt: '2026-09-26T11:00:00',
    durationMinutes: 78,
    kcal: 380,
    entries: [
      {
        exerciseId: 'barbell-squat',
        sets: makeSets('l0926-sq', [
          [8, 92.5, 8],
          [6, 102.5, 9],
          [6, 102.5, 9],
        ]),
      },
      {
        exerciseId: 'leg-press',
        sets: makeSets('l0926-lp', [
          [12, 165, 8],
          [12, 175, 9],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-09-21',
    templateId: 'tpl-push',
    title: 'Push V3',
    colorId: 'rose',
    startedAt: '2026-09-21T18:00:00',
    durationMinutes: 70,
    kcal: 340,
    entries: [
      {
        exerciseId: 'bench-press',
        sets: makeSets('l0921-bp', [
          [8, 80, 8],
          [6, 87.5, 9],
          [6, 87.5, 9],
        ]),
      },
      {
        exerciseId: 'incline-db-press',
        sets: makeSets('l0921-idp', [
          [10, 30, 8],
          [10, 30, 8.5],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-09-16',
    templateId: 'tpl-pull',
    title: 'Pull (V3) lat pull-over',
    colorId: 'amber',
    startedAt: '2026-09-16T18:15:00',
    durationMinutes: 74,
    kcal: 355,
    entries: [
      {
        exerciseId: 'deadlift',
        sets: makeSets('l0916-dl', [
          [5, 120, 8],
          [5, 127.5, 8.5],
        ]),
      },
      {
        exerciseId: 'barbell-row',
        sets: makeSets('l0916-br', [
          [10, 70, 8],
          [10, 72.5, 8.5],
        ]),
      },
    ],
  },
  {
    id: 'log-2026-09-10',
    templateId: 'tpl-upper',
    title: 'Upper V3 (machine pullover)',
    colorId: 'emerald',
    startedAt: '2026-09-10T18:10:00',
    durationMinutes: 75,
    kcal: 360,
    entries: [
      {
        exerciseId: 'lat-pulldown',
        sets: makeSets('l0910-lp', [
          [12, 67.5, 8],
          [10, 72.5, 8.5],
        ]),
      },
      {
        exerciseId: 'incline-machine-press',
        sets: makeSets('l0910-imp', [
          [10, 75, 8],
          [10, 80, 9],
        ]),
      },
    ],
  },
]

export const INITIAL_PINNED_GRAPHS: PinnedGraphConfig[] = [
  {
    id: 'pin-overview-lifted',
    kind: 'overview-lifted',
    title: 'Poids soulevé (28 jours)',
    subtitle: 'Progression cumulée vs période précédente',
  },
  {
    id: 'pin-bench-1rm',
    kind: 'exercise-1rm',
    exerciseId: 'bench-press',
    title: 'Développé couché · 1RM estimé',
    subtitle: 'Formule Epley sur toutes les séances',
  },
]
