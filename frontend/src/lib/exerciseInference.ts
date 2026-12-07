import type { ExerciseCategory, ExerciseDefinition, MovementPattern } from '../types/workout'

type Muscles = Pick<ExerciseDefinition, 'primaryMuscles' | 'secondaryMuscles' | 'pattern'>

/**
 * Muscles and movement guessed from an exercise name (English or French), for
 * exercises imported from a CSV that are not in the catalog. Rules are tried in
 * order: the most specific ones come first ("leg curl" before "curl").
 */
const MUSCLE_RULES: Array<[RegExp, Muscles]> = [
  [/calf|mollet/, { primaryMuscles: ['calves'], secondaryMuscles: [], pattern: 'legs' }],
  [/adduct/, { primaryMuscles: ['adductors'], secondaryMuscles: [], pattern: 'legs' }],
  [/abduct/, { primaryMuscles: ['abductors'], secondaryMuscles: ['glutes'], pattern: 'legs' }],
  [
    /leg curl|ischio|hamstring|nordic/,
    { primaryMuscles: ['hamstrings'], secondaryMuscles: [], pattern: 'legs' },
  ],
  [
    /romanian|roumain|stiff|rdl|good morning/,
    { primaryMuscles: ['hamstrings', 'glutes'], secondaryMuscles: ['lower_back'], pattern: 'legs' },
  ],
  [
    /hip thrust|glute|fessier|kickback|bridge/,
    { primaryMuscles: ['glutes'], secondaryMuscles: ['hamstrings'], pattern: 'legs' },
  ],
  [/leg extension|extension (des )?jambes/, { primaryMuscles: ['quads'], secondaryMuscles: [], pattern: 'legs' }],
  [
    /squat|leg press|presse|lunge|fente|step.?up/,
    { primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['adductors'], pattern: 'legs' },
  ],
  [
    /deadlift|soulevé de terre/,
    { primaryMuscles: ['glutes', 'hamstrings', 'lower_back'], secondaryMuscles: ['trapezius', 'forearms'], pattern: 'legs' },
  ],
  [/back extension|hyperextension|lombaire/, { primaryMuscles: ['lower_back'], secondaryMuscles: ['glutes'], pattern: 'core' }],
  [/crunch|sit.?up|leg raise|plank|gainage|\babs?\b|abdo/, { primaryMuscles: ['abs'], secondaryMuscles: ['obliques'], pattern: 'core' }],
  [/oblique|twist|woodchop/, { primaryMuscles: ['obliques'], secondaryMuscles: ['abs'], pattern: 'core' }],
  [/wrist|poignet|forearm|avant.?bras|supination|reverse (barbell |ez )?curl/, { primaryMuscles: ['forearms'], secondaryMuscles: ['biceps'], pattern: 'pull' }],
  [/curl/, { primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'], pattern: 'pull' }],
  [
    /tricep|pushdown|skull|jm press|dip|extension (au |à la )?(poulie|nuque)|french press/,
    { primaryMuscles: ['triceps'], secondaryMuscles: [], pattern: 'push' },
  ],
  [
    /rear delt|face pull|reverse fly|reverse cable fl|oiseau|deltoïde post/,
    { primaryMuscles: ['shoulders'], secondaryMuscles: ['upper_back'], pattern: 'pull' },
  ],
  [/lateral raise|front raise|élévation/, { primaryMuscles: ['shoulders'], secondaryMuscles: [], pattern: 'push' }],
  [
    /shoulder press|overhead press|military|arnold|développé militaire|épaules/,
    { primaryMuscles: ['shoulders'], secondaryMuscles: ['triceps'], pattern: 'push' },
  ],
  [/shrug|haussement|trap/, { primaryMuscles: ['trapezius'], secondaryMuscles: [], pattern: 'pull' }],
  [
    /pulldown|pull.?up|chin.?up|traction|tirage vertical|pullover/,
    { primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'upper_back'], pattern: 'pull' },
  ],
  [/row|rowing|tirage/, { primaryMuscles: ['upper_back', 'lats'], secondaryMuscles: ['biceps'], pattern: 'pull' }],
  [
    /bench|chest|pec|fly|flye|push.?up|pompe|développé|press/,
    { primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders'], pattern: 'push' },
  ],
]

const CATEGORY_RULES: Array<[RegExp, ExerciseCategory]> = [
  [/smith|machine|hack|pendulum|belt squat|leg press|presse|leg extension|leg curl|pec deck/, 'machine'],
  [/cable|rope|poulie|corde|pushdown|pulldown|face pull/, 'cable'],
  [/dumbbell|haltère|\bdb\b/, 'dumbbell'],
  [/barbell|barre|\bez\b|t-bar|deadlift|squat|bench|jm press|overhead press/, 'barbell'],
  [/pull.?up|chin.?up|dip|push.?up|pompe|traction|plank|leg raise|bodyweight/, 'bodyweight'],
]

export function inferExerciseFromName(name: string): {
  category: ExerciseCategory
  pattern: MovementPattern
  primaryMuscles: ExerciseDefinition['primaryMuscles']
  secondaryMuscles: ExerciseDefinition['secondaryMuscles']
} {
  const key = name.toLowerCase()
  const muscles = MUSCLE_RULES.find(([re]) => re.test(key))?.[1]
  const category = CATEGORY_RULES.find(([re]) => re.test(key))?.[1] ?? 'machine'
  return {
    category,
    pattern: muscles?.pattern ?? 'push',
    primaryMuscles: muscles ? [...muscles.primaryMuscles] : [],
    secondaryMuscles: muscles ? [...muscles.secondaryMuscles] : [],
  }
}
