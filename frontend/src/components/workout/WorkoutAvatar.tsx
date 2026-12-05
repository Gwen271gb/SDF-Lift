import { MaterialShape, type MaterialShapeName } from '@/components/ui/MaterialShape'
import { getWorkoutColorHex } from '@/data/workoutColors'
import { cn } from '@/lib/utils'
import type { WorkoutColorToken } from '@/types/workout'

const SHAPES: MaterialShapeName[] = [
  'cookie9',
  'clover4',
  'sunny',
  'flower',
  'puffy',
  'gem',
  'cookie6',
  'pentagon',
  'softBurst',
  'clover8',
  'arch',
  'cookie4',
]

/** Stable Material shape for a workout (its "avatar"), derived from a key. */
export function workoutShape(key: string): MaterialShapeName {
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return SHAPES[h % SHAPES.length]
}

export function workoutInitials(name: string) {
  const words = name.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean)
  const second = words[1]?.match(/^[A-Za-z0-9]/) ? words[1][0] : ''
  return ((words[0]?.[0] ?? '') + second).toUpperCase()
}

interface WorkoutAvatarProps {
  /** Key used to pick the shape (template id, or the workout title for logs). */
  shapeKey: string
  name: string
  colorId: WorkoutColorToken
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE = {
  sm: 'h-9 w-9 text-label-large-emphasized',
  md: 'h-12 w-12 text-title-medium-emphasized',
  lg: 'h-16 w-16 text-title-large-emphasized',
} as const

/** Expressive workout avatar: a Material shape in the workout color with its initials. */
export function WorkoutAvatar({ shapeKey, name, colorId, size = 'md', className }: WorkoutAvatarProps) {
  return (
    <MaterialShape
      shape={workoutShape(shapeKey)}
      fill="fill-current"
      className={cn(SIZE[size], className)}
      style={{ color: getWorkoutColorHex(colorId) }}
    >
      <span className="text-surface">{workoutInitials(name)}</span>
    </MaterialShape>
  )
}
