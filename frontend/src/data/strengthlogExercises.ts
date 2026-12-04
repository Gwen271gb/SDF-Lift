// Catalogue étendu issu du répertoire officiel StrengthLog (362 exercices bilingues EN/FR).
// Complète les 36 exercices canoniques d'exerciseCatalog.ts.
import type { ExerciseDefinition } from '@/types/workout'

export const STRENGTHLOG_EXTENDED_EXERCISES: ExerciseDefinition[] = [
  {
    "id": "sl-assisted-dips",
    "name": "Dips assistés",
    "nameFr": "Dips assistés",
    "nameEn": "Assisted Dip",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest",
      "triceps"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-band-assisted-bench-press",
    "name": "Développé couché assisté élastique",
    "nameFr": "Développé couché assisté élastique",
    "nameEn": "Band-Assisted Bench Press",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-bench-press-against-band",
    "name": "Développé couché avec élastique",
    "nameFr": "Développé couché avec élastique",
    "nameEn": "Bench Press Against Band",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-board-press",
    "name": "Développé couché sur planche (Board Press)",
    "nameFr": "Développé couché sur planche (Board Press)",
    "nameEn": "Board Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-cable-chest-press",
    "name": "Développé poitrine poulie",
    "nameFr": "Développé poitrine poulie",
    "nameEn": "Cable Chest Press",
    "category": "cable",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-clap-push-up",
    "name": "Pompes claquées",
    "nameFr": "Pompes claquées",
    "nameEn": "Clap Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-close-grip-bench-press",
    "name": "Développé couché prise serrée",
    "nameFr": "Développé couché prise serrée",
    "nameEn": "Close-Grip Bench Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-close-grip-feet-up-bench-press",
    "name": "Développé couché serré pieds levés",
    "nameFr": "Développé couché serré pieds levés",
    "nameEn": "Close-Grip Feet-Up Bench Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-cobra-push-up",
    "name": "Pompes cobra",
    "nameFr": "Pompes cobra",
    "nameEn": "Cobra Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-decline-bench-press",
    "name": "Développé décliné barre",
    "nameFr": "Développé décliné barre",
    "nameEn": "Decline Bench Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-decline-push-up",
    "name": "Pompes déclinées",
    "nameFr": "Pompes déclinées",
    "nameEn": "Decline Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-chest-fly",
    "name": "Écartés couchés haltères",
    "nameFr": "Écartés couchés haltères",
    "nameEn": "Dumbbell Chest Fly",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders"
    ]
  },
  {
    "id": "sl-dumbbell-chest-press",
    "name": "Développé couché haltères",
    "nameFr": "Développé couché haltères",
    "nameEn": "Dumbbell Chest Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-decline-chest-press",
    "name": "Développé décliné haltères",
    "nameFr": "Développé décliné haltères",
    "nameEn": "Dumbbell Decline Chest Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-floor-press",
    "name": "Floor Press haltères",
    "nameFr": "Floor Press haltères",
    "nameEn": "Dumbbell Floor Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-pullover",
    "name": "Pull-over haltère",
    "nameFr": "Pull-over haltère",
    "nameEn": "Dumbbell Pullover",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest",
      "lats"
    ],
    "secondaryMuscles": [
      "triceps"
    ]
  },
  {
    "id": "sl-feet-up-bench-press",
    "name": "Développé couché pieds levés",
    "nameFr": "Développé couché pieds levés",
    "nameEn": "Feet-Up Bench Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-floor-press",
    "name": "Floor Press barre",
    "nameFr": "Floor Press barre",
    "nameEn": "Floor Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-incline-bench-press",
    "name": "Développé incliné barre",
    "nameFr": "Développé incliné barre",
    "nameEn": "Incline Bench Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps"
    ],
    "isCompound": true
  },
  {
    "id": "sl-incline-push-up",
    "name": "Pompes inclinées",
    "nameFr": "Pompes inclinées",
    "nameEn": "Incline Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-floor-press",
    "name": "Floor Press kettlebell",
    "nameFr": "Floor Press kettlebell",
    "nameEn": "Kettlebell Floor Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kneeling-incline-push-up",
    "name": "Pompes inclinées sur genoux",
    "nameFr": "Pompes inclinées sur genoux",
    "nameEn": "Kneeling Incline Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kneeling-push-up",
    "name": "Pompes sur genoux",
    "nameFr": "Pompes sur genoux",
    "nameEn": "Kneeling Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-machine-chest-press",
    "name": "Développé poitrine machine",
    "nameFr": "Développé poitrine machine",
    "nameEn": "Machine Chest Press",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-medicine-ball-chest-pass",
    "name": "Lancer poitrine medecine ball",
    "nameFr": "Lancer poitrine medecine ball",
    "nameEn": "Medicine Ball Chest Pass",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-pec-deck",
    "name": "Pec Deck (Butterfly)",
    "nameFr": "Pec Deck (Butterfly)",
    "nameEn": "Pec Deck",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders"
    ]
  },
  {
    "id": "sl-pin-bench-press",
    "name": "Développé couché sur sécurités (Pin Press)",
    "nameFr": "Développé couché sur sécurités (Pin Press)",
    "nameEn": "Pin Bench Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-plank-to-push-up",
    "name": "Gainage commando (Planche vers pompe)",
    "nameFr": "Gainage commando (Planche vers pompe)",
    "nameEn": "Plank to Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-push-up",
    "name": "Pompes",
    "nameFr": "Pompes",
    "nameEn": "Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-push-up-against-wall",
    "name": "Pompes au mur",
    "nameFr": "Pompes au mur",
    "nameEn": "Push-Up Against Wall",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-push-ups-with-feet-in-rings",
    "name": "Pompes pieds aux anneaux",
    "nameFr": "Pompes pieds aux anneaux",
    "nameEn": "Push-Ups With Feet in Rings",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-resistance-band-chest-fly",
    "name": "Écartés poitrine élastique",
    "nameFr": "Écartés poitrine élastique",
    "nameEn": "Resistance Band Chest Fly",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders"
    ]
  },
  {
    "id": "sl-ring-dip",
    "name": "Dips aux anneaux",
    "nameFr": "Dips aux anneaux",
    "nameEn": "Ring Dip",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest",
      "triceps"
    ],
    "secondaryMuscles": [
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-seated-cable-chest-fly",
    "name": "Écartés assis poulie",
    "nameFr": "Écartés assis poulie",
    "nameEn": "Seated Cable Chest Fly",
    "category": "cable",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders"
    ]
  },
  {
    "id": "sl-smith-machine-bench-press",
    "name": "Développé couché Smith Machine",
    "nameFr": "Développé couché Smith Machine",
    "nameEn": "Smith Machine Bench Press",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-incline-bench-press",
    "name": "Développé incliné Smith Machine",
    "nameFr": "Développé incliné Smith Machine",
    "nameEn": "Smith Machine Incline Bench Press",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "chest",
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-reverse-grip-bench-press",
    "name": "Développé couché supination Smith Machine",
    "nameFr": "Développé couché supination Smith Machine",
    "nameEn": "Smith Machine Reverse Grip Bench Press",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "triceps",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-standing-resistance-band-chest-fly",
    "name": "Écartés debout élastique",
    "nameFr": "Écartés debout élastique",
    "nameEn": "Standing Resistance Band Chest Fly",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "chest"
    ],
    "secondaryMuscles": [
      "shoulders"
    ]
  },
  {
    "id": "sl-arnold-press",
    "name": "Développé Arnold",
    "nameFr": "Développé Arnold",
    "nameEn": "Arnold Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-band-external-shoulder-rotation",
    "name": "Rotation externe épaule élastique",
    "nameFr": "Rotation externe épaule élastique",
    "nameEn": "Band External Shoulder Rotation",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-band-internal-shoulder-rotation",
    "name": "Rotation interne épaule élastique",
    "nameFr": "Rotation interne épaule élastique",
    "nameEn": "Band Internal Shoulder Rotation",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-band-pull-apart",
    "name": "Écartés élastique (Band Pull-Apart)",
    "nameFr": "Écartés élastique (Band Pull-Apart)",
    "nameEn": "Band Pull-Apart",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-banded-face-pull",
    "name": "Face Pull élastique",
    "nameFr": "Face Pull élastique",
    "nameEn": "Banded Face Pull",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-barbell-front-raise",
    "name": "Élévations frontales barre",
    "nameFr": "Élévations frontales barre",
    "nameEn": "Barbell Front Raise",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-barbell-rear-delt-row",
    "name": "Rowing arrière d'épaule barre",
    "nameFr": "Rowing arrière d'épaule barre",
    "nameEn": "Barbell Rear Delt Row",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-barbell-upright-row",
    "name": "Tirage menton barre",
    "nameFr": "Tirage menton barre",
    "nameEn": "Barbell Upright Row",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "trapezius"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-behind-the-neck-press",
    "name": "Développé nuque barre",
    "nameFr": "Développé nuque barre",
    "nameEn": "Behind the Neck Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-internal-shoulder-rotations",
    "name": "Rotation interne épaule poulie",
    "nameFr": "Rotation interne épaule poulie",
    "nameEn": "Cable Internal Shoulder Rotation",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-cable-external-shoulder-rotation",
    "name": "Rotation externe épaule poulie",
    "nameFr": "Rotation externe épaule poulie",
    "nameEn": "Cable External Shoulder Rotation",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-cable-rear-delt-row",
    "name": "Rowing arrière d'épaule poulie",
    "nameFr": "Rowing arrière d'épaule poulie",
    "nameEn": "Cable Rear Delt Row",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-cuban-press",
    "name": "Développé cubain",
    "nameFr": "Développé cubain",
    "nameEn": "Cuban Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-devils-press",
    "name": "Devil's Press haltères",
    "nameFr": "Devil's Press haltères",
    "nameEn": "Devils Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-front-raise",
    "name": "Élévations frontales haltères",
    "nameFr": "Élévations frontales haltères",
    "nameEn": "Dumbbell Front Raise",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-dumbbell-horizontal-internal-shoulder-rotation",
    "name": "Rotation interne épaule haltère",
    "nameFr": "Rotation interne épaule haltère",
    "nameEn": "Dumbbell Horizontal Internal Shoulder Rotation",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-dumbbell-horizontal-external-shoulder-rotation",
    "name": "Rotation externe épaule haltère",
    "nameFr": "Rotation externe épaule haltère",
    "nameEn": "Dumbbell Horizontal External Shoulder Rotation",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-dumbbell-lateral-raise",
    "name": "Élévations latérales haltères",
    "nameFr": "Élévations latérales haltères",
    "nameEn": "Dumbbell Lateral Raise",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-dumbbell-rear-delt-row",
    "name": "Rowing arrière d'épaule haltères",
    "nameFr": "Rowing arrière d'épaule haltères",
    "nameEn": "Dumbbell Rear Delt Row",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-front-hold",
    "name": "Maintien frontal (Front Hold)",
    "nameFr": "Maintien frontal (Front Hold)",
    "nameEn": "Front Hold",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-handstand-push-up",
    "name": "Pompes poirier (Handstand Push-Up)",
    "nameFr": "Pompes poirier (Handstand Push-Up)",
    "nameEn": "Handstand Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-jerk",
    "name": "Jeté barre (Jerk)",
    "nameFr": "Jeté barre (Jerk)",
    "nameEn": "Jerk",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-halo",
    "name": "Halo kettlebell",
    "nameFr": "Halo kettlebell",
    "nameEn": "Kettlebell Halo",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-kettlebell-press",
    "name": "Développé épaule kettlebell",
    "nameFr": "Développé épaule kettlebell",
    "nameEn": "Kettlebell Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-push-press",
    "name": "Push Press kettlebell",
    "nameFr": "Push Press kettlebell",
    "nameEn": "Kettlebell Push Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-landmine-press",
    "name": "Développé Landmine",
    "nameFr": "Développé Landmine",
    "nameEn": "Landmine Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-lying-dumbbell-external-shoulder-rotation",
    "name": "Rotation externe allongé haltère",
    "nameFr": "Rotation externe allongé haltère",
    "nameEn": "Lying Dumbbell External Shoulder Rotation",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-lying-dumbbell-internal-shoulder-rotation",
    "name": "Rotation interne allongé haltère",
    "nameFr": "Rotation interne allongé haltère",
    "nameEn": "Lying Dumbbell Internal Shoulder Rotation",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-machine-lateral-raise",
    "name": "Élévations latérales machine",
    "nameFr": "Élévations latérales machine",
    "nameEn": "Machine Lateral Raise",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-machine-shoulder-press",
    "name": "Développé épaules machine",
    "nameFr": "Développé épaules machine",
    "nameEn": "Machine Shoulder Press",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-monkey-row",
    "name": "Tirage menton haltères (Monkey Row)",
    "nameFr": "Tirage menton haltères (Monkey Row)",
    "nameEn": "Monkey Row",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "trapezius"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-one-arm-landmine-press",
    "name": "Développé Landmine un bras",
    "nameFr": "Développé Landmine un bras",
    "nameEn": "One-Arm Landmine Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-plate-front-raise",
    "name": "Élévations frontales disque",
    "nameFr": "Élévations frontales disque",
    "nameEn": "Plate Front Raise",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-poliquin-raise",
    "name": "Élévations Poliquin",
    "nameFr": "Élévations Poliquin",
    "nameEn": "Poliquin Raise",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-power-jerk",
    "name": "Power Jerk barre",
    "nameFr": "Power Jerk barre",
    "nameEn": "Power Jerk",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-push-press",
    "name": "Push Press barre",
    "nameFr": "Push Press barre",
    "nameEn": "Push Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-resistance-band-lateral-raise",
    "name": "Élévations latérales élastique",
    "nameFr": "Élévations latérales élastique",
    "nameEn": "Resistance Band Lateral Raise",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-reverse-dumbbell-flyes",
    "name": "Oiseau haltères",
    "nameFr": "Oiseau haltères",
    "nameEn": "Reverse Dumbbell Flyes",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-reverse-dumbbell-flyes-on-incline-bench",
    "name": "Oiseau haltères banc incliné",
    "nameFr": "Oiseau haltères banc incliné",
    "nameEn": "Reverse Dumbbell Flyes on Incline Bench",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-reverse-machine-fly",
    "name": "Oiseau machine (Rear Delt)",
    "nameFr": "Oiseau machine (Rear Delt)",
    "nameEn": "Reverse Machine Fly",
    "category": "machine",
    "pattern": "pull",
    "primaryMuscles": [
      "shoulders",
      "upper_back"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-seated-dumbbell-shoulder-press",
    "name": "Développé épaules assis haltères",
    "nameFr": "Développé épaules assis haltères",
    "nameEn": "Seated Dumbbell Shoulder Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-seated-barbell-overhead-press",
    "name": "Développé militaire assis barre",
    "nameFr": "Développé militaire assis barre",
    "nameEn": "Seated Barbell Overhead Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-seated-kettlebell-press",
    "name": "Développé assis kettlebell",
    "nameFr": "Développé assis kettlebell",
    "nameEn": "Seated Kettlebell Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-seated-smith-machine-shoulder-press",
    "name": "Développé épaules Smith Machine",
    "nameFr": "Développé épaules Smith Machine",
    "nameEn": "Seated Smith Machine Shoulder Press",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-landmine-press",
    "name": "Développé Landmine Smith Machine",
    "nameFr": "Développé Landmine Smith Machine",
    "nameEn": "Smith Machine Landmine Press",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-snatch-grip-behind-the-neck-press",
    "name": "Développé nuque prise arraché",
    "nameFr": "Développé nuque prise arraché",
    "nameEn": "Snatch Grip Behind the Neck Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-squat-jerk",
    "name": "Squat Jerk barre",
    "nameFr": "Squat Jerk barre",
    "nameEn": "Squat Jerk",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-split-jerk",
    "name": "Jeté fente (Split Jerk)",
    "nameFr": "Jeté fente (Split Jerk)",
    "nameEn": "Split Jerk",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-turkish-get-up",
    "name": "Relevé turc (Turkish Get-Up)",
    "nameFr": "Relevé turc (Turkish Get-Up)",
    "nameEn": "Turkish Get-Up",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-wall-walk",
    "name": "Marche murale (Wall Walk)",
    "nameFr": "Marche murale (Wall Walk)",
    "nameEn": "Wall Walk",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-z-press",
    "name": "Z Press barre",
    "nameFr": "Z Press barre",
    "nameEn": "Z Press",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "shoulders"
    ],
    "secondaryMuscles": [
      "triceps",
      "trapezius"
    ],
    "isCompound": true
  },
  {
    "id": "sl-barbell-curl",
    "name": "Curl biceps barre",
    "nameFr": "Curl biceps barre",
    "nameEn": "Barbell Curl",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-barbell-preacher-curl",
    "name": "Curl pupitre barre",
    "nameFr": "Curl pupitre barre",
    "nameEn": "Barbell Preacher Curl",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-bayesian-curl",
    "name": "Curl bayésien poulie",
    "nameFr": "Curl bayésien poulie",
    "nameEn": "Bayesian Curl",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-bodyweight-curl",
    "name": "Curl poids de corps",
    "nameFr": "Curl poids de corps",
    "nameEn": "Bodyweight Curl",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-cable-crossover-bicep-curl",
    "name": "Curl poulie vis-à-vis",
    "nameFr": "Curl poulie vis-à-vis",
    "nameEn": "Cable Crossover Bicep Curl",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-cable-curl-with-bar",
    "name": "Curl poulie basse barre",
    "nameFr": "Curl poulie basse barre",
    "nameEn": "Cable Curl With Bar",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-cable-curl-with-rope",
    "name": "Curl poulie basse corde",
    "nameFr": "Curl poulie basse corde",
    "nameEn": "Cable Curl With Rope",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-concentration-curl",
    "name": "Curl concentré haltère",
    "nameFr": "Curl concentré haltère",
    "nameEn": "Concentration Curl",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-drag-curl",
    "name": "Drag Curl barre",
    "nameFr": "Drag Curl barre",
    "nameEn": "Drag Curl",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-dumbbell-curl",
    "name": "Curl biceps haltères",
    "nameFr": "Curl biceps haltères",
    "nameEn": "Dumbbell Curl",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-dumbbell-preacher-curl",
    "name": "Curl pupitre haltère",
    "nameFr": "Curl pupitre haltère",
    "nameEn": "Dumbbell Preacher Curl",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-kettlebell-curl",
    "name": "Curl kettlebell",
    "nameFr": "Curl kettlebell",
    "nameEn": "Kettlebell Curl",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-lying-bicep-cable-curl-on-bench",
    "name": "Curl allongé banc poulie",
    "nameFr": "Curl allongé banc poulie",
    "nameEn": "Lying Bicep Cable Curl on Bench",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-lying-bicep-cable-curl-on-floor",
    "name": "Curl allongé sol poulie",
    "nameFr": "Curl allongé sol poulie",
    "nameEn": "Lying Bicep Cable Curl on Floor",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-machine-bicep-curl",
    "name": "Curl biceps machine",
    "nameFr": "Curl biceps machine",
    "nameEn": "Machine Bicep Curl",
    "category": "machine",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-overhead-cable-curl",
    "name": "Curl poulie haute",
    "nameFr": "Curl poulie haute",
    "nameEn": "Overhead Cable Curl",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-reverse-barbell-curl",
    "name": "Curl inversé barre",
    "nameFr": "Curl inversé barre",
    "nameEn": "Reverse Barbell Curl",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps",
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-reverse-dumbbell-curl",
    "name": "Curl inversé haltères",
    "nameFr": "Curl inversé haltères",
    "nameEn": "Reverse Dumbbell Curl",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps",
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-resistance-band-curl",
    "name": "Curl biceps élastique",
    "nameFr": "Curl biceps élastique",
    "nameEn": "Resistance Band Curl",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-spider-curl",
    "name": "Spider Curl",
    "nameFr": "Spider Curl",
    "nameEn": "Spider Curl",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps"
    ],
    "secondaryMuscles": [
      "forearms"
    ]
  },
  {
    "id": "sl-zottman-curl",
    "name": "Curl Zottman",
    "nameFr": "Curl Zottman",
    "nameEn": "Zottman Curl",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "biceps",
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-barbell-standing-triceps-extension",
    "name": "Extension triceps debout barre",
    "nameFr": "Extension triceps debout barre",
    "nameEn": "Barbell Standing Triceps Extension",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-barbell-incline-triceps-extension",
    "name": "Extension triceps incliné barre",
    "nameFr": "Extension triceps incliné barre",
    "nameEn": "Barbell Incline Triceps Extension",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-bench-dip",
    "name": "Dips sur banc",
    "nameFr": "Dips sur banc",
    "nameEn": "Bench Dip",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [
      "chest",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-crossbody-cable-triceps-extension",
    "name": "Extension triceps croisée poulie",
    "nameFr": "Extension triceps croisée poulie",
    "nameEn": "Crossbody Cable Triceps Extension",
    "category": "cable",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-close-grip-push-up",
    "name": "Pompes diamant / prise serrée",
    "nameFr": "Pompes diamant / prise serrée",
    "nameEn": "Close-Grip Push-Up",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [
      "chest",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-lying-triceps-extension",
    "name": "Extension triceps couché haltères",
    "nameFr": "Extension triceps couché haltères",
    "nameEn": "Dumbbell Lying Triceps Extension",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-dumbbell-standing-triceps-extension",
    "name": "Extension triceps nuque haltère",
    "nameFr": "Extension triceps nuque haltère",
    "nameEn": "Dumbbell Standing Triceps Extension",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-lying-triceps-extension-ez-bar",
    "name": "Barre au front barre EZ",
    "nameFr": "Barre au front barre EZ",
    "nameEn": "EZ Bar Lying Triceps Extension",
    "category": "barbell",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-machine-overhead-triceps-extension",
    "name": "Extension triceps machine",
    "nameFr": "Extension triceps machine",
    "nameEn": "Machine Overhead Triceps Extension",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-overhead-cable-triceps-extension",
    "name": "Extension triceps poulie basse nuque",
    "nameFr": "Extension triceps poulie basse nuque",
    "nameEn": "Overhead Cable Triceps Extension (Lower Position)",
    "category": "cable",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-overhead-cable-triceps-extension-upper-position",
    "name": "Extension triceps poulie haute nuque",
    "nameFr": "Extension triceps poulie haute nuque",
    "nameEn": "Overhead Cable Triceps Extension (Upper Position)",
    "category": "cable",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-smith-machine-skull-crushers",
    "name": "Skull Crusher Smith Machine",
    "nameFr": "Skull Crusher Smith Machine",
    "nameEn": "Smith Machine Skull Crushers",
    "category": "machine",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-tate-press",
    "name": "Tate Press haltères",
    "nameFr": "Tate Press haltères",
    "nameEn": "Tate Press",
    "category": "dumbbell",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": [
      "chest",
      "shoulders"
    ],
    "isCompound": true
  },
  {
    "id": "sl-triceps-bodyweight-extension",
    "name": "Extension triceps poids de corps",
    "nameFr": "Extension triceps poids de corps",
    "nameEn": "Tricep Bodyweight Extension",
    "category": "bodyweight",
    "pattern": "push",
    "primaryMuscles": [
      "triceps"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-air-squat",
    "name": "Squat poids de corps",
    "nameFr": "Squat poids de corps",
    "nameEn": "Air Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-banded-hip-march",
    "name": "Marche hanche élastique",
    "nameFr": "Marche hanche élastique",
    "nameEn": "Banded Hip March",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-barbell-hack-squat",
    "name": "Hack Squat barre",
    "nameFr": "Hack Squat barre",
    "nameEn": "Barbell Hack Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-barbell-lunge",
    "name": "Fentes barre",
    "nameFr": "Fentes barre",
    "nameEn": "Barbell Lunge",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-barbell-walking-lunges",
    "name": "Fentes marchées barre",
    "nameFr": "Fentes marchées barre",
    "nameEn": "Barbell Walking Lunge",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-belt-squats",
    "name": "Belt Squat",
    "nameFr": "Belt Squat",
    "nameEn": "Belt Squat",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-body-weight-lunge",
    "name": "Fentes poids de corps",
    "nameFr": "Fentes poids de corps",
    "nameEn": "Body Weight Lunge",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-bodyweight-leg-curl",
    "name": "Leg curl poids de corps",
    "nameFr": "Leg curl poids de corps",
    "nameEn": "Bodyweight Leg Curl",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ]
  },
  {
    "id": "sl-box-jump",
    "name": "Sauts sur boîte (Box Jump)",
    "nameFr": "Sauts sur boîte (Box Jump)",
    "nameEn": "Box Jump",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-box-squat",
    "name": "Box Squat barre",
    "nameFr": "Box Squat barre",
    "nameEn": "Box Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-bulgarian-split-squat",
    "name": "Squat bulgare (Bulgarian Split Squat)",
    "nameFr": "Squat bulgare (Bulgarian Split Squat)",
    "nameEn": "Bulgarian Split Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-cable-machine-hip-adduction",
    "name": "Adduction hanche poulie",
    "nameFr": "Adduction hanche poulie",
    "nameEn": "Cable Machine Hip Adduction",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "adductors"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-chair-squats",
    "name": "Squat sur chaise",
    "nameFr": "Squat sur chaise",
    "nameEn": "Chair Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-curtsy-lunge",
    "name": "Fentes croisées (Curtsy Lunge)",
    "nameFr": "Fentes croisées (Curtsy Lunge)",
    "nameEn": "Curtsy Lunge",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-depth-jump",
    "name": "Depth Jump (Pliométrie)",
    "nameFr": "Depth Jump (Pliométrie)",
    "nameEn": "Depth Jump",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-lunge",
    "name": "Fentes haltères",
    "nameFr": "Fentes haltères",
    "nameEn": "Dumbbell Lunge",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-walking-lunge",
    "name": "Fentes marchées haltères",
    "nameFr": "Fentes marchées haltères",
    "nameEn": "Dumbbell Walking Lunge",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-squat",
    "name": "Squat haltères",
    "nameFr": "Squat haltères",
    "nameEn": "Dumbbell Squat",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-front-squat",
    "name": "Squat avant (Front Squat)",
    "nameFr": "Squat avant (Front Squat)",
    "nameEn": "Front Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-glute-ham-raise",
    "name": "Glute Ham Raise (GHR)",
    "nameFr": "Glute Ham Raise (GHR)",
    "nameEn": "Glute Ham Raise",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ]
  },
  {
    "id": "sl-goblet-squat",
    "name": "Goblet Squat",
    "nameFr": "Goblet Squat",
    "nameEn": "Goblet Squat",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-ground-to-overhead",
    "name": "Ground to Overhead",
    "nameFr": "Ground to Overhead",
    "nameEn": "Ground to Overhead",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-hack-squat-machine",
    "name": "Hack Squat machine",
    "nameFr": "Hack Squat machine",
    "nameEn": "Hack Squat Machine",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-half-body-weight-squats",
    "name": "Demi-squat poids de corps",
    "nameFr": "Demi-squat poids de corps",
    "nameEn": "Half Air Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-heel-walks",
    "name": "Marche sur talons",
    "nameFr": "Marche sur talons",
    "nameEn": "Heel Walk",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-hip-adduction-against-band",
    "name": "Adduction hanche élastique",
    "nameFr": "Adduction hanche élastique",
    "nameEn": "Hip Adduction Against Band",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "adductors"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-jump-squat",
    "name": "Squat sauté",
    "nameFr": "Squat sauté",
    "nameEn": "Jump Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-jumping-lunges",
    "name": "Fentes sautées",
    "nameFr": "Fentes sautées",
    "nameEn": "Jumping Lunge",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-front-squat",
    "name": "Front Squat kettlebell",
    "nameFr": "Front Squat kettlebell",
    "nameEn": "Kettlebell Front Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-thrusters",
    "name": "Thrusters kettlebell",
    "nameFr": "Thrusters kettlebell",
    "nameEn": "Kettlebell Thrusters",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-tibialis-raise",
    "name": "Relevé tibial kettlebell",
    "nameFr": "Relevé tibial kettlebell",
    "nameEn": "Kettlebell Tibialis Raise",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-landmine-hack-squat",
    "name": "Hack Squat Landmine",
    "nameFr": "Hack Squat Landmine",
    "nameEn": "Landmine Hack Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-landmine-squat",
    "name": "Squat Landmine",
    "nameFr": "Squat Landmine",
    "nameEn": "Landmine Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-lateral-bound",
    "name": "Sauts latéraux",
    "nameFr": "Sauts latéraux",
    "nameEn": "Lateral Bound",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-leg-curl-on-ball",
    "name": "Leg curl swiss ball",
    "nameFr": "Leg curl swiss ball",
    "nameEn": "Leg Curl On Ball",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ]
  },
  {
    "id": "sl-nordic-hamstring-eccentric",
    "name": "Nordic Curl (ischios)",
    "nameFr": "Nordic Curl (ischios)",
    "nameEn": "Nordic Hamstring Eccentric",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ]
  },
  {
    "id": "sl-one-legged-leg-extension",
    "name": "Leg extension unijambiste",
    "nameFr": "Leg extension unijambiste",
    "nameEn": "One-Legged Leg Extension",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-one-legged-lying-leg-curl",
    "name": "Leg curl allongé unijambiste",
    "nameFr": "Leg curl allongé unijambiste",
    "nameEn": "One-Legged Lying Leg Curl",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ]
  },
  {
    "id": "sl-one-legged-seated-leg-curl",
    "name": "Leg curl assis unijambiste",
    "nameFr": "Leg curl assis unijambiste",
    "nameEn": "One-Legged Seated Leg Curl",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ]
  },
  {
    "id": "sl-pause-squat",
    "name": "Squat pausé",
    "nameFr": "Squat pausé",
    "nameEn": "Pause Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-pendulum-squat",
    "name": "Pendulum Squat machine",
    "nameFr": "Pendulum Squat machine",
    "nameEn": "Pendulum Squat",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-pin-squat",
    "name": "Pin Squat barre",
    "nameFr": "Pin Squat barre",
    "nameEn": "Pin Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-pistol-squat",
    "name": "Pistol Squat",
    "nameFr": "Pistol Squat",
    "nameEn": "Pistol Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-poliquin-step-up",
    "name": "Step-Up Poliquin",
    "nameFr": "Step-Up Poliquin",
    "nameEn": "Poliquin Step-Up",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-prisoner-get-up",
    "name": "Relevé prisonnier",
    "nameFr": "Relevé prisonnier",
    "nameEn": "Prisoner Get Up",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-reverse-barbell-lunge",
    "name": "Fentes arrière barre",
    "nameFr": "Fentes arrière barre",
    "nameEn": "Reverse Barbell Lunge",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-reverse-body-weight-lunges",
    "name": "Fentes arrière poids de corps",
    "nameFr": "Fentes arrière poids de corps",
    "nameEn": "Reverse Body Weight Lunge",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-reverse-dumbbell-lunge",
    "name": "Fentes arrière haltères",
    "nameFr": "Fentes arrière haltères",
    "nameEn": "Reverse Dumbbell Lunge",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-reverse-nordic",
    "name": "Reverse Nordic (quadriceps)",
    "nameFr": "Reverse Nordic (quadriceps)",
    "nameEn": "Reverse Nordic",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-romanian-deadlift",
    "name": "Soulevé de terre roumain barre",
    "nameFr": "Soulevé de terre roumain barre",
    "nameEn": "Romanian Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes"
    ],
    "secondaryMuscles": [
      "lower_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-safety-bar-squat",
    "name": "Squat Safety Bar (SSB)",
    "nameFr": "Squat Safety Bar (SSB)",
    "nameEn": "Safety Bar Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-shallow-lunges-bodyweight",
    "name": "Petites fentes poids de corps",
    "nameFr": "Petites fentes poids de corps",
    "nameEn": "Shallow Body Weight Lunge",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-side-lunges-bodyweight",
    "name": "Fentes latérales poids de corps",
    "nameFr": "Fentes latérales poids de corps",
    "nameEn": "Side Lunges (Bodyweight)",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-sled-push",
    "name": "Poussée de traîneau (Sled Push)",
    "nameFr": "Poussée de traîneau (Sled Push)",
    "nameEn": "Sled Push",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-bulgarian-split-squat",
    "name": "Squat bulgare Smith Machine",
    "nameFr": "Squat bulgare Smith Machine",
    "nameEn": "Smith Machine Bulgarian Split Squat",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-front-squat",
    "name": "Front Squat Smith Machine",
    "nameFr": "Front Squat Smith Machine",
    "nameEn": "Smith Machine Front Squat",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-lunge",
    "name": "Fentes Smith Machine",
    "nameFr": "Fentes Smith Machine",
    "nameEn": "Smith Machine Lunge",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-squat",
    "name": "Squat Smith Machine",
    "nameFr": "Squat Smith Machine",
    "nameEn": "Smith Machine Squat",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-sumo-squat",
    "name": "Squat sumo",
    "nameFr": "Squat sumo",
    "nameEn": "Sumo Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-standing-cable-leg-extension",
    "name": "Leg extension debout poulie",
    "nameFr": "Leg extension debout poulie",
    "nameEn": "Standing Cable Leg Extension",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-standing-hip-flexor-raise",
    "name": "Relevé fléchisseur hanche debout",
    "nameFr": "Relevé fléchisseur hanche debout",
    "nameEn": "Standing Hip Flexor Raise",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-standing-leg-curl",
    "name": "Leg curl debout machine",
    "nameFr": "Leg curl debout machine",
    "nameEn": "Standing Leg Curl",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings"
    ],
    "secondaryMuscles": [
      "glutes",
      "calves"
    ]
  },
  {
    "id": "sl-step-up",
    "name": "Step-Up (Montées sur banc)",
    "nameFr": "Step-Up (Montées sur banc)",
    "nameEn": "Step Up",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-tibialis-band-pull",
    "name": "Flexion tibiale élastique",
    "nameFr": "Flexion tibiale élastique",
    "nameEn": "Tibialis Band Pull",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-tibialis-raise",
    "name": "Relevé tibial (Tibialis Raise)",
    "nameFr": "Relevé tibial (Tibialis Raise)",
    "nameEn": "Tibialis Raise",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-vertical-leg-press",
    "name": "Presse à cuisses verticale",
    "nameFr": "Presse à cuisses verticale",
    "nameEn": "Vertical Leg Press",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-zercher-squat",
    "name": "Squat Zercher",
    "nameFr": "Squat Zercher",
    "nameEn": "Zercher Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-zombie-squat",
    "name": "Squat Zombie",
    "nameFr": "Squat Zombie",
    "nameEn": "Zombie Squat",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "adductors"
    ],
    "isCompound": true
  },
  {
    "id": "sl-assisted-chin-up",
    "name": "Tractions supination assistées",
    "nameFr": "Tractions supination assistées",
    "nameEn": "Assisted Chin-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-assisted-pull-up",
    "name": "Tractions pronation assistées",
    "nameFr": "Tractions pronation assistées",
    "nameEn": "Assisted Pull-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-back-extension",
    "name": "Extensions lombaires banc",
    "nameFr": "Extensions lombaires banc",
    "nameEn": "Back Extension",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "lower_back",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-banded-muscle-up",
    "name": "Muscle-Up assisté élastique",
    "nameFr": "Muscle-Up assisté élastique",
    "nameEn": "Banded Muscle-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-barbell-shrug",
    "name": "Shrugs barre",
    "nameFr": "Shrugs barre",
    "nameEn": "Barbell Shrug",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "trapezius"
    ],
    "secondaryMuscles": [
      "forearms",
      "upper_back"
    ]
  },
  {
    "id": "sl-block-clean",
    "name": "Épaulé sur blocs",
    "nameFr": "Épaulé sur blocs",
    "nameEn": "Block Clean",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-block-snatch",
    "name": "Arraché sur blocs",
    "nameFr": "Arraché sur blocs",
    "nameEn": "Block Snatch",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-cable-wide-grip-seated-row",
    "name": "Tirage horizontal prise large poulie",
    "nameFr": "Tirage horizontal prise large poulie",
    "nameEn": "Cable Wide Grip Seated Row",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-chest-supported-dumbbell-row",
    "name": "Rowing haltères poitrine appuyée",
    "nameFr": "Rowing haltères poitrine appuyée",
    "nameEn": "Chest-Supported Dumbbell Row",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-chest-to-bar",
    "name": "Tractions poitrine barre (Chest to Bar)",
    "nameFr": "Tractions poitrine barre (Chest to Bar)",
    "nameEn": "Chest to Bar",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-chin-up",
    "name": "Tractions supination (Chin-Up)",
    "nameFr": "Tractions supination (Chin-Up)",
    "nameEn": "Chin-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-clean",
    "name": "Épaulé (Clean)",
    "nameFr": "Épaulé (Clean)",
    "nameEn": "Clean",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-clean-and-jerk",
    "name": "Épaulé-jeté (Clean & Jerk)",
    "nameFr": "Épaulé-jeté (Clean & Jerk)",
    "nameEn": "Clean and Jerk",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-close-grip-chin-up",
    "name": "Tractions supination prise serrée",
    "nameFr": "Tractions supination prise serrée",
    "nameEn": "Close-Grip Chin-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-close-grip-lat-pulldown",
    "name": "Tirage vertical prise serrée",
    "nameFr": "Tirage vertical prise serrée",
    "nameEn": "Close-Grip Lat Pulldown",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-deficit-deadlift",
    "name": "Soulevé de terre en déficit",
    "nameFr": "Soulevé de terre en déficit",
    "nameEn": "Deficit Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-deadlift",
    "name": "Soulevé de terre haltères",
    "nameFr": "Soulevé de terre haltères",
    "nameEn": "Dumbbell Deadlift",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-row",
    "name": "Rowing haltère un bras",
    "nameFr": "Rowing haltère un bras",
    "nameEn": "Dumbbell Row",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-shrug",
    "name": "Shrugs haltères",
    "nameFr": "Shrugs haltères",
    "nameEn": "Dumbbell Shrug",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "trapezius"
    ],
    "secondaryMuscles": [
      "forearms",
      "upper_back"
    ]
  },
  {
    "id": "sl-floor-back-extension",
    "name": "Extensions lombaires au sol",
    "nameFr": "Extensions lombaires au sol",
    "nameEn": "Floor Back Extension",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "lower_back",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-good-morning",
    "name": "Good Morning barre",
    "nameFr": "Good Morning barre",
    "nameEn": "Good Morning",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-gorilla-row",
    "name": "Gorilla Row kettlebells",
    "nameFr": "Gorilla Row kettlebells",
    "nameEn": "Gorilla Row",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-hang-clean",
    "name": "Épaulé suspendu (Hang Clean)",
    "nameFr": "Épaulé suspendu (Hang Clean)",
    "nameEn": "Hang Clean",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-hang-power-clean",
    "name": "Hang Power Clean",
    "nameFr": "Hang Power Clean",
    "nameEn": "Hang Power Clean",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-hang-power-snatch",
    "name": "Hang Power Snatch",
    "nameFr": "Hang Power Snatch",
    "nameEn": "Hang Power Snatch",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-hang-snatch",
    "name": "Arraché suspendu (Hang Snatch)",
    "nameFr": "Arraché suspendu (Hang Snatch)",
    "nameEn": "Hang Snatch",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-inverted-row",
    "name": "Rowing inversé (Tractions australiennes)",
    "nameFr": "Rowing inversé (Tractions australiennes)",
    "nameEn": "Inverted Row",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-inverted-row-with-underhand-grip",
    "name": "Rowing inversé supination",
    "nameFr": "Rowing inversé supination",
    "nameEn": "Inverted Row with Underhand Grip",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-jefferson-curl",
    "name": "Jefferson Curl",
    "nameFr": "Jefferson Curl",
    "nameEn": "Jefferson Curl",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-jumping-muscle-up",
    "name": "Muscle-Up sauté",
    "nameFr": "Muscle-Up sauté",
    "nameEn": "Jumping Muscle-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-clean",
    "name": "Épaulé kettlebell",
    "nameFr": "Épaulé kettlebell",
    "nameEn": "Kettlebell Clean",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-clean-and-jerk",
    "name": "Épaulé-jeté kettlebell",
    "nameFr": "Épaulé-jeté kettlebell",
    "nameEn": "Kettlebell Clean & Jerk",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-clean-and-press",
    "name": "Clean & Press kettlebell",
    "nameFr": "Clean & Press kettlebell",
    "nameEn": "Kettlebell Clean & Press",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-row",
    "name": "Rowing kettlebell",
    "nameFr": "Rowing kettlebell",
    "nameEn": "Kettlebell Row",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-snatch",
    "name": "Arraché kettlebell",
    "nameFr": "Arraché kettlebell",
    "nameEn": "Kettlebell Snatch",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-swing",
    "name": "Swing kettlebell",
    "nameFr": "Swing kettlebell",
    "nameEn": "Kettlebell Swing",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kroc-row",
    "name": "Kroc Row haltère",
    "nameFr": "Kroc Row haltère",
    "nameEn": "Kroc Row",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-lat-pulldown-with-neutral-grip",
    "name": "Tirage vertical prise neutre",
    "nameFr": "Tirage vertical prise neutre",
    "nameEn": "Lat Pulldown With Neutral Grip",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-lat-pulldown-with-supinated-grip",
    "name": "Tirage vertical supination",
    "nameFr": "Tirage vertical supination",
    "nameEn": "Lat Pulldown With Supinated Grip",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-machine-lat-pulldown",
    "name": "Tirage vertical machine",
    "nameFr": "Tirage vertical machine",
    "nameEn": "Machine Lat Pulldown",
    "category": "machine",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-bar-muscle-up",
    "name": "Muscle-Up barre",
    "nameFr": "Muscle-Up barre",
    "nameEn": "Muscle-Up (Bar)",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-ring-muscle-up",
    "name": "Muscle-Up anneaux",
    "nameFr": "Muscle-Up anneaux",
    "nameEn": "Muscle-Up (Rings)",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-neutral-close-grip-lat-pulldown",
    "name": "Tirage vertical prise serrée neutre",
    "nameFr": "Tirage vertical prise serrée neutre",
    "nameEn": "Neutral Close-Grip Lat Pulldown",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-one-handed-cable-row",
    "name": "Tirage horizontal un bras poulie",
    "nameFr": "Tirage horizontal un bras poulie",
    "nameEn": "One-Handed Cable Row",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-one-handed-kettlebell-swing",
    "name": "Swing kettlebell un bras",
    "nameFr": "Swing kettlebell un bras",
    "nameEn": "One-Handed Kettlebell Swing",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-one-handed-lat-pulldown",
    "name": "Tirage vertical un bras",
    "nameFr": "Tirage vertical un bras",
    "nameEn": "One-Handed Lat Pulldown",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-pause-deadlift",
    "name": "Soulevé de terre pausé",
    "nameFr": "Soulevé de terre pausé",
    "nameEn": "Pause Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-pendlay-row",
    "name": "Rowing Pendlay barre",
    "nameFr": "Rowing Pendlay barre",
    "nameEn": "Pendlay Row",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-power-clean",
    "name": "Épaulé puissance (Power Clean)",
    "nameFr": "Épaulé puissance (Power Clean)",
    "nameEn": "Power Clean",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-power-snatch",
    "name": "Arraché puissance (Power Snatch)",
    "nameFr": "Arraché puissance (Power Snatch)",
    "nameEn": "Power Snatch",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-pull-ups-with-a-neutral-grip",
    "name": "Tractions prise neutre",
    "nameFr": "Tractions prise neutre",
    "nameEn": "Pull-Up With a Neutral Grip",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-rack-pull",
    "name": "Rack Pull (Soulevé partiel)",
    "nameFr": "Rack Pull (Soulevé partiel)",
    "nameEn": "Rack Pull",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-renegade-row",
    "name": "Rowing Renegade",
    "nameFr": "Rowing Renegade",
    "nameEn": "Renegade Row",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-rope-lat-pulldown",
    "name": "Pull-over poulie corde",
    "nameFr": "Pull-over poulie corde",
    "nameEn": "Rope Pulldown",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ]
  },
  {
    "id": "sl-ring-pull-up",
    "name": "Tractions aux anneaux",
    "nameFr": "Tractions aux anneaux",
    "nameEn": "Ring Pull-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-ring-row",
    "name": "Rowing aux anneaux",
    "nameFr": "Rowing aux anneaux",
    "nameEn": "Ring Row",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-scap-pull-up",
    "name": "Tractions scapulaires",
    "nameFr": "Tractions scapulaires",
    "nameEn": "Scap Pull-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ]
  },
  {
    "id": "sl-seal-row",
    "name": "Seal Row barre",
    "nameFr": "Seal Row barre",
    "nameEn": "Seal Row",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-seated-machine-row",
    "name": "Rowing assis machine",
    "nameFr": "Rowing assis machine",
    "nameEn": "Seated Machine Row",
    "category": "machine",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-single-leg-deadlift-with-kettlebell",
    "name": "Soulevé de terre unijambiste kettlebell",
    "nameFr": "Soulevé de terre unijambiste kettlebell",
    "nameEn": "Single Leg Deadlift with Kettlebell",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-deadlift",
    "name": "Soulevé de terre Smith Machine",
    "nameFr": "Soulevé de terre Smith Machine",
    "nameEn": "Smith Machine Deadlift",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-smith-machine-one-handed-row",
    "name": "Rowing un bras Smith Machine",
    "nameFr": "Rowing un bras Smith Machine",
    "nameEn": "Smith Machine One-Handed Row",
    "category": "machine",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-snatch",
    "name": "Arraché (Snatch)",
    "nameFr": "Arraché (Snatch)",
    "nameEn": "Snatch",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "upper_back",
      "glutes",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings",
      "shoulders",
      "trapezius",
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-snatch-grip-deadlift",
    "name": "Soulevé de terre prise arraché",
    "nameFr": "Soulevé de terre prise arraché",
    "nameEn": "Snatch Grip Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-stiff-legged-deadlift",
    "name": "Soulevé de terre jambes tendues",
    "nameFr": "Soulevé de terre jambes tendues",
    "nameEn": "Stiff-Legged Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-straight-arm-lat-pulldown",
    "name": "Pull-over poulie haute bras tendus",
    "nameFr": "Pull-over poulie haute bras tendus",
    "nameEn": "Straight Arm Lat Pulldown",
    "category": "cable",
    "pattern": "pull",
    "primaryMuscles": [
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "upper_back",
      "forearms"
    ]
  },
  {
    "id": "sl-sumo-deadlift",
    "name": "Soulevé de terre sumo",
    "nameFr": "Soulevé de terre sumo",
    "nameEn": "Sumo Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-superman-raise",
    "name": "Superman (lombaires sol)",
    "nameFr": "Superman (lombaires sol)",
    "nameEn": "Superman Raise",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "lower_back",
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-t-bar-row",
    "name": "Rowing barre T (T-Bar Row)",
    "nameFr": "Rowing barre T (T-Bar Row)",
    "nameEn": "T-Bar Row",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-towel-row",
    "name": "Rowing serviette",
    "nameFr": "Rowing serviette",
    "nameEn": "Towel Row",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "upper_back",
      "lats"
    ],
    "secondaryMuscles": [
      "biceps",
      "trapezius",
      "forearms"
    ],
    "isCompound": true
  },
  {
    "id": "sl-trap-bar-deadlift-with-high-handles",
    "name": "Soulevé de terre Trap Bar poignées hautes",
    "nameFr": "Soulevé de terre Trap Bar poignées hautes",
    "nameEn": "Trap Bar Deadlift With High Handles",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-trap-bar-deadlift-with-low-handles",
    "name": "Soulevé de terre Trap Bar poignées basses",
    "nameFr": "Soulevé de terre Trap Bar poignées basses",
    "nameEn": "Trap Bar Deadlift With Low Handles",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "hamstrings",
      "glutes",
      "lower_back"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius",
      "forearms",
      "quads"
    ],
    "isCompound": true
  },
  {
    "id": "sl-banded-side-kick",
    "name": "Abduction latérale élastique",
    "nameFr": "Abduction latérale élastique",
    "nameEn": "Banded Side Kicks",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "abductors",
      "glutes"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-cable-glute-kickback",
    "name": "Kickback fessiers poulie",
    "nameFr": "Kickback fessiers poulie",
    "nameEn": "Cable Glute Kickback",
    "category": "cable",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-cable-pull-through",
    "name": "Pull-Through poulie basse",
    "nameFr": "Pull-Through poulie basse",
    "nameEn": "Cable Pull Through",
    "category": "cable",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-cable-machine-hip-abduction",
    "name": "Abduction hanche poulie",
    "nameFr": "Abduction hanche poulie",
    "nameEn": "Cable Machine Hip Abduction",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "abductors",
      "glutes"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-clamshells",
    "name": "Coquillages (Clamshells)",
    "nameFr": "Coquillages (Clamshells)",
    "nameEn": "Clamshells",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "abductors",
      "glutes"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-cossack-squat",
    "name": "Squat cosaque",
    "nameFr": "Squat cosaque",
    "nameEn": "Cossack Squat",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes",
      "adductors",
      "quads"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-death-march-with-dumbbells",
    "name": "Marche ischios haltères (Death March)",
    "nameFr": "Marche ischios haltères (Death March)",
    "nameEn": "Death March with Dumbbells",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-donkey-kicks",
    "name": "Donkey Kicks (fessiers)",
    "nameFr": "Donkey Kicks (fessiers)",
    "nameEn": "Donkey Kicks",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-dumbbell-romanian-deadlift",
    "name": "Soulevé de terre roumain haltères",
    "nameFr": "Soulevé de terre roumain haltères",
    "nameEn": "Dumbbell Romanian Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-dumbbell-frog-pumps",
    "name": "Frog Pumps haltère",
    "nameFr": "Frog Pumps haltère",
    "nameEn": "Dumbbell Frog Pumps",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-fire-hydrants",
    "name": "Fire Hydrants (fessiers)",
    "nameFr": "Fire Hydrants (fessiers)",
    "nameEn": "Fire Hydrants",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "abductors",
      "glutes"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-frog-pumps",
    "name": "Frog Pumps",
    "nameFr": "Frog Pumps",
    "nameEn": "Frog Pumps",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-glute-bridge",
    "name": "Pont fessier (Glute Bridge)",
    "nameFr": "Pont fessier (Glute Bridge)",
    "nameEn": "Glute Bridge",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-hip-abduction-against-band",
    "name": "Abduction hanche élastique",
    "nameFr": "Abduction hanche élastique",
    "nameEn": "Hip Abduction Against Band",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "abductors",
      "glutes"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-hip-thrust",
    "name": "Hip Thrust barre",
    "nameFr": "Hip Thrust barre",
    "nameEn": "Hip Thrust",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-hip-thrust-with-band-around-knees",
    "name": "Hip Thrust avec élastique",
    "nameFr": "Hip Thrust avec élastique",
    "nameEn": "Hip Thrust With Band Around Knees",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-kettlebell-windmill",
    "name": "Moulin kettlebell (Windmill)",
    "nameFr": "Moulin kettlebell (Windmill)",
    "nameEn": "Kettlebell Windmill",
    "category": "dumbbell",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-lateral-walk-with-band",
    "name": "Marche latérale élastique",
    "nameFr": "Marche latérale élastique",
    "nameEn": "Lateral Walk With Band",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "abductors",
      "glutes"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-machine-glute-kickbacks",
    "name": "Kickback fessiers machine",
    "nameFr": "Kickback fessiers machine",
    "nameEn": "Machine Glute Kickbacks",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-one-legged-glute-bridge",
    "name": "Pont fessier unijambiste",
    "nameFr": "Pont fessier unijambiste",
    "nameEn": "One-Legged Glute Bridge",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-one-legged-hip-thrust",
    "name": "Hip Thrust unijambiste",
    "nameFr": "Hip Thrust unijambiste",
    "nameEn": "One-Legged Hip Thrust",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-reverse-hyperextension",
    "name": "Reverse Hyperextension",
    "nameFr": "Reverse Hyperextension",
    "nameEn": "Reverse Hyperextension",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-smith-machine-hip-thrust",
    "name": "Hip Thrust Smith Machine",
    "nameFr": "Hip Thrust Smith Machine",
    "nameEn": "Smith Machine Hip Thrust",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ],
    "isCompound": true
  },
  {
    "id": "sl-single-leg-romanian-deadlift",
    "name": "Soulevé de terre roumain unijambiste",
    "nameFr": "Soulevé de terre roumain unijambiste",
    "nameEn": "Single Leg Romanian Deadlift",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "lower_back"
    ],
    "isCompound": true
  },
  {
    "id": "sl-standing-hip-abduction-against-band",
    "name": "Abduction debout élastique",
    "nameFr": "Abduction debout élastique",
    "nameEn": "Standing Hip Abduction Against Band",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "abductors",
      "glutes"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-standing-glute-kickback-in-machine",
    "name": "Kickback fessiers debout machine",
    "nameFr": "Kickback fessiers debout machine",
    "nameEn": "Standing Glute Kickback in Machine",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-standing-glute-push-down",
    "name": "Extension hanche debout machine",
    "nameFr": "Extension hanche debout machine",
    "nameEn": "Standing Glute Push Down",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "glutes"
    ],
    "secondaryMuscles": [
      "hamstrings"
    ]
  },
  {
    "id": "sl-ball-slams",
    "name": "Slams medecine ball",
    "nameFr": "Slams medecine ball",
    "nameEn": "Ball Slams",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-bicycle-crunch",
    "name": "Crunch vélo",
    "nameFr": "Crunch vélo",
    "nameEn": "Bicycle Crunch",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-captains-chair-knee-raise",
    "name": "Relevés de genoux chaise romaine",
    "nameFr": "Relevés de genoux chaise romaine",
    "nameEn": "Captain's Chair Knee Raise",
    "category": "machine",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-captains-chair-leg-raise",
    "name": "Relevés de jambes chaise romaine",
    "nameFr": "Relevés de jambes chaise romaine",
    "nameEn": "Captain's Chair Leg Raise",
    "category": "machine",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-copenhagen-plank",
    "name": "Planche de Copenhague",
    "nameFr": "Planche de Copenhague",
    "nameEn": "Copenhagen Plank",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-core-twist",
    "name": "Rotation du tronc",
    "nameFr": "Rotation du tronc",
    "nameEn": "Core Twist",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-crunch",
    "name": "Crunch au sol",
    "nameFr": "Crunch au sol",
    "nameEn": "Crunch",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-dead-bugs",
    "name": "Dead Bug",
    "nameFr": "Dead Bug",
    "nameEn": "Dead Bug",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-dead-bugs-with-dumbbells",
    "name": "Dead Bug avec haltères",
    "nameFr": "Dead Bug avec haltères",
    "nameEn": "Dead Bug With Dumbbells",
    "category": "dumbbell",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-dragon-flag",
    "name": "Dragon Flag",
    "nameFr": "Dragon Flag",
    "nameEn": "Dragon Flag",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-dumbbell-side-bend",
    "name": "Flexions latérales haltère",
    "nameFr": "Flexions latérales haltère",
    "nameEn": "Dumbbell Side Bend",
    "category": "dumbbell",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-dynamic-side-plank",
    "name": "Planche latérale dynamique",
    "nameFr": "Planche latérale dynamique",
    "nameEn": "Dynamic Side Plank",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-hanging-knee-raise",
    "name": "Relevés de genoux suspendu",
    "nameFr": "Relevés de genoux suspendu",
    "nameEn": "Hanging Knee Raise",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-hanging-sit-up",
    "name": "Sit-Up suspendu",
    "nameFr": "Sit-Up suspendu",
    "nameEn": "Hanging Sit-Up",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-hanging-windshield-wiper",
    "name": "Essuie-glaces suspendu",
    "nameFr": "Essuie-glaces suspendu",
    "nameEn": "Hanging Windshield Wiper",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-high-to-low-wood-chop-with-band",
    "name": "Bûcheron haut-bas élastique",
    "nameFr": "Bûcheron haut-bas élastique",
    "nameEn": "High to Low Wood Chop with Band",
    "category": "cable",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-cable-machine-wood-chop-high-to-low",
    "name": "Bûcheron haut-bas poulie",
    "nameFr": "Bûcheron haut-bas poulie",
    "nameEn": "High to Low Wood Chop with Cable",
    "category": "cable",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-hollow-body-crunch",
    "name": "Crunch Hollow Body",
    "nameFr": "Crunch Hollow Body",
    "nameEn": "Hollow Body Crunch",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-hollow-hold",
    "name": "Gainage creux (Hollow Hold)",
    "nameFr": "Gainage creux (Hollow Hold)",
    "nameEn": "Hollow Hold",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-horizontal-wood-chop-with-band",
    "name": "Rotation horizontale élastique",
    "nameFr": "Rotation horizontale élastique",
    "nameEn": "Horizontal Wood Chop with Band",
    "category": "cable",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-horizontal-wood-chop-with-cable",
    "name": "Rotation horizontale poulie",
    "nameFr": "Rotation horizontale poulie",
    "nameEn": "Horizontal Wood Chop with Cable",
    "category": "cable",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-jackknife-sit-up",
    "name": "V-Up / Jackknife",
    "nameFr": "V-Up / Jackknife",
    "nameEn": "Jackknife Sit-Up",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-kettlebell-plank-pull-through",
    "name": "Planche tirage kettlebell",
    "nameFr": "Planche tirage kettlebell",
    "nameEn": "Kettlebell Plank Pull Through",
    "category": "dumbbell",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-kneeling-ab-wheel-roll-out",
    "name": "Roulette abdos à genoux (Ab Wheel)",
    "nameFr": "Roulette abdos à genoux (Ab Wheel)",
    "nameEn": "Kneeling Ab Wheel Roll-Out",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-kneeling-plank",
    "name": "Planche sur genoux",
    "nameFr": "Planche sur genoux",
    "nameEn": "Kneeling Plank",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-kneeling-side-plank",
    "name": "Planche latérale sur genoux",
    "nameFr": "Planche latérale sur genoux",
    "nameEn": "Kneeling Side Plank",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-landmine-rotation",
    "name": "Rotations Landmine",
    "nameFr": "Rotations Landmine",
    "nameEn": "Landmine Rotation",
    "category": "barbell",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-l-sit",
    "name": "L-Sit",
    "nameFr": "L-Sit",
    "nameEn": "L-Sit",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-band-wood-chop-low-to-high",
    "name": "Bûcheron bas-haut élastique",
    "nameFr": "Bûcheron bas-haut élastique",
    "nameEn": "Low to High Wood Chop with Band",
    "category": "cable",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-cable-machine-wood-chop-low-to-high",
    "name": "Bûcheron bas-haut poulie",
    "nameFr": "Bûcheron bas-haut poulie",
    "nameEn": "Low to High Wood Chop with Cable",
    "category": "cable",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-lying-leg-raise",
    "name": "Relevés de jambes au sol",
    "nameFr": "Relevés de jambes au sol",
    "nameEn": "Lying Leg Raise",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-lying-windshield-wiper",
    "name": "Essuie-glaces au sol",
    "nameFr": "Essuie-glaces au sol",
    "nameEn": "Lying Windshield Wiper",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-lying-windshield-wiper-with-bent-knees",
    "name": "Essuie-glaces genoux fléchis",
    "nameFr": "Essuie-glaces genoux fléchis",
    "nameEn": "Lying Windshield Wiper with Bent Knees",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-machine-crunch",
    "name": "Crunch machine",
    "nameFr": "Crunch machine",
    "nameEn": "Machine Crunch",
    "category": "machine",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-mountain-climbers",
    "name": "Mountain Climbers",
    "nameFr": "Mountain Climbers",
    "nameEn": "Mountain Climbers",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-oblique-crunch",
    "name": "Crunch obliques",
    "nameFr": "Crunch obliques",
    "nameEn": "Oblique Crunch",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-oblique-sit-up",
    "name": "Sit-Up obliques",
    "nameFr": "Sit-Up obliques",
    "nameEn": "Oblique Sit-Up",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-pallof-press",
    "name": "Pallof Press poulie",
    "nameFr": "Pallof Press poulie",
    "nameEn": "Pallof Press",
    "category": "cable",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-plank",
    "name": "Planche (Gainage)",
    "nameFr": "Planche (Gainage)",
    "nameEn": "Plank",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-plank-with-leg-lifts",
    "name": "Planche avec levés de jambe",
    "nameFr": "Planche avec levés de jambe",
    "nameEn": "Plank with Leg Lifts",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-plank-with-shoulder-taps",
    "name": "Planche touches épaules",
    "nameFr": "Planche touches épaules",
    "nameEn": "Plank with Shoulder Taps",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-side-plank",
    "name": "Planche latérale",
    "nameFr": "Planche latérale",
    "nameEn": "Side Plank",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "obliques",
      "abs"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-sit-up",
    "name": "Sit-Up (Relevés de buste)",
    "nameFr": "Sit-Up (Relevés de buste)",
    "nameEn": "Sit-Up",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-weighted-plank",
    "name": "Planche lestée",
    "nameFr": "Planche lestée",
    "nameEn": "Weighted Plank",
    "category": "bodyweight",
    "pattern": "core",
    "primaryMuscles": [
      "abs"
    ],
    "secondaryMuscles": [
      "obliques"
    ]
  },
  {
    "id": "sl-barbell-standing-calf-raise",
    "name": "Mollets debout barre",
    "nameFr": "Mollets debout barre",
    "nameEn": "Barbell Standing Calf Raise",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-barbell-seated-calf-raise",
    "name": "Mollets assis barre",
    "nameFr": "Mollets assis barre",
    "nameEn": "Barbell Seated Calf Raise",
    "category": "barbell",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-calf-raise-in-leg-press",
    "name": "Mollets à la presse",
    "nameFr": "Mollets à la presse",
    "nameEn": "Calf Raise in Leg Press",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-donkey-calf-raises",
    "name": "Mollets Donkey",
    "nameFr": "Mollets Donkey",
    "nameEn": "Donkey Calf Raise",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-eccentric-heel-drop",
    "name": "Descente talon excentrique",
    "nameFr": "Descente talon excentrique",
    "nameEn": "Eccentric Heel Drop",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-heel-raise",
    "name": "Extensions mollets poids de corps",
    "nameFr": "Extensions mollets poids de corps",
    "nameEn": "Heel Raise",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-seated-calf-raise",
    "name": "Mollets assis machine",
    "nameFr": "Mollets assis machine",
    "nameEn": "Seated Calf Raise",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "calves"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-barbell-wrist-curl",
    "name": "Flexions poignets barre",
    "nameFr": "Flexions poignets barre",
    "nameEn": "Barbell Wrist Curl",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-barbell-wrist-curl-behind-the-back",
    "name": "Flexions poignets dos barre",
    "nameFr": "Flexions poignets dos barre",
    "nameEn": "Barbell Wrist Curl Behind the Back",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-bar-hang",
    "name": "Suspension barre fixe (Dead Hang)",
    "nameFr": "Suspension barre fixe (Dead Hang)",
    "nameEn": "Bar Hang",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-dumbbell-wrist-curl",
    "name": "Flexions poignets haltères",
    "nameFr": "Flexions poignets haltères",
    "nameEn": "Dumbbell Wrist Curl",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-farmers-walk",
    "name": "Marche du fermier (Farmer's Walk)",
    "nameFr": "Marche du fermier (Farmer's Walk)",
    "nameEn": "Farmers Walk",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius"
    ]
  },
  {
    "id": "sl-fat-bar-deadlift",
    "name": "Soulevé de terre barre épaisse",
    "nameFr": "Soulevé de terre barre épaisse",
    "nameEn": "Fat Bar Deadlift",
    "category": "bodyweight",
    "pattern": "legs",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius"
    ]
  },
  {
    "id": "sl-gripper",
    "name": "Pince de préhension (Gripper)",
    "nameFr": "Pince de préhension (Gripper)",
    "nameEn": "Gripper",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-one-handed-bar-hang",
    "name": "Suspension un bras",
    "nameFr": "Suspension un bras",
    "nameEn": "One-Handed Bar Hang",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-plate-pinch",
    "name": "Pincement de disque (Plate Pinch)",
    "nameFr": "Pincement de disque (Plate Pinch)",
    "nameEn": "Plate Pinch",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-plate-wrist-curl",
    "name": "Flexions poignets disque",
    "nameFr": "Flexions poignets disque",
    "nameEn": "Plate Wrist Curl",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-towel-pull-up",
    "name": "Tractions serviette",
    "nameFr": "Tractions serviette",
    "nameEn": "Towel Pull-Up",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": [
      "upper_back",
      "trapezius"
    ]
  },
  {
    "id": "sl-wrist-roller",
    "name": "Bobine d'Andrieu (Wrist Roller)",
    "nameFr": "Bobine d'Andrieu (Wrist Roller)",
    "nameEn": "Wrist Roller",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-barbell-wrist-extension",
    "name": "Extensions poignets barre",
    "nameFr": "Extensions poignets barre",
    "nameEn": "Barbell Wrist Extension",
    "category": "barbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-dumbbell-wrist-extension",
    "name": "Extensions poignets haltères",
    "nameFr": "Extensions poignets haltères",
    "nameEn": "Dumbbell Wrist Extension",
    "category": "dumbbell",
    "pattern": "pull",
    "primaryMuscles": [
      "forearms"
    ],
    "secondaryMuscles": []
  },
  {
    "id": "sl-lying-neck-curl",
    "name": "Flexion cou allongé",
    "nameFr": "Flexion cou allongé",
    "nameEn": "Lying Neck Curl",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "neck"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-lying-neck-extension",
    "name": "Extension cou allongé",
    "nameFr": "Extension cou allongé",
    "nameEn": "Lying Neck Extension",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "neck"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-prone-neck-bridge",
    "name": "Pont cou ventral",
    "nameFr": "Pont cou ventral",
    "nameEn": "Prone Neck Bridge",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "neck"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-supine-neck-bridge",
    "name": "Pont cou dorsal",
    "nameFr": "Pont cou dorsal",
    "nameEn": "Supine Neck Bridge",
    "category": "bodyweight",
    "pattern": "pull",
    "primaryMuscles": [
      "neck"
    ],
    "secondaryMuscles": [
      "trapezius"
    ]
  },
  {
    "id": "sl-rowing-machine",
    "name": "Rameur (Concept2)",
    "nameFr": "Rameur (Concept2)",
    "nameEn": "Rowing Machine",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "calves",
      "glutes"
    ]
  },
  {
    "id": "sl-stationary-bike",
    "name": "Vélo stationnaire",
    "nameFr": "Vélo stationnaire",
    "nameEn": "Stationary Bike",
    "category": "machine",
    "pattern": "legs",
    "primaryMuscles": [
      "quads",
      "hamstrings"
    ],
    "secondaryMuscles": [
      "calves",
      "glutes"
    ]
  }
]
