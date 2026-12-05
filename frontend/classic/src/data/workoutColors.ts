import { getCatalogLanguage } from '@/data/exerciseCatalog'
import type { WorkoutColorOption, WorkoutColorToken } from '@/types/workout'

function lbl(fr: string, en: string): string {
  return getCatalogLanguage() === 'en' ? en : fr
}

export const WORKOUT_COLORS: WorkoutColorOption[] = [
  {
    id: 'cyan',
    label: 'Cyan',
    defaultTag: 'Cyan',
    hex: '#38bdf8',
  },
  {
    id: 'rose',
    get label() {
      return lbl('Corail', 'Coral')
    },
    get defaultTag() {
      return lbl('Corail', 'Coral')
    },
    hex: '#fb7185',
  },
  {
    id: 'amber',
    get label() {
      return lbl('Ambre', 'Amber')
    },
    get defaultTag() {
      return lbl('Ambre', 'Amber')
    },
    hex: '#fb923c',
  },
  {
    id: 'emerald',
    get label() {
      return lbl('Émeraude', 'Emerald')
    },
    get defaultTag() {
      return lbl('Émeraude', 'Emerald')
    },
    hex: '#34d399',
  },
  {
    id: 'violet',
    label: 'Violet',
    defaultTag: 'Violet',
    hex: '#a78bfa',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    defaultTag: 'Indigo',
    hex: '#818cf8',
  },
  {
    id: 'lime',
    label: 'Lime',
    defaultTag: 'Lime',
    hex: '#a3e635',
  },
  {
    id: 'slate',
    get label() {
      return lbl('Argent', 'Silver')
    },
    get defaultTag() {
      return lbl('Argent', 'Silver')
    },
    hex: '#cbd5e1',
  },
]

let customColorTags: Partial<Record<WorkoutColorToken, string>> = {}

export function syncWorkoutColorTags(
  overrides: Partial<Record<WorkoutColorToken, string>>,
) {
  customColorTags = overrides
}

const COLOR_MAP = new Map<WorkoutColorToken, WorkoutColorOption>(
  WORKOUT_COLORS.map((c) => [c.id, c]),
)

export function getWorkoutColor(colorId: WorkoutColorToken): WorkoutColorOption {
  const base = COLOR_MAP.get(colorId) ?? WORKOUT_COLORS[0]
  const customTag = customColorTags[base.id]?.trim()
  return customTag ? { ...base, defaultTag: customTag } : base
}

export function getWorkoutCustomTag(colorId: WorkoutColorToken): string | null {
  const customTag = customColorTags[colorId]?.trim()
  return customTag || null
}

export function getWorkoutColorHex(colorId: WorkoutColorToken): string {
  return getWorkoutColor(colorId).hex
}
