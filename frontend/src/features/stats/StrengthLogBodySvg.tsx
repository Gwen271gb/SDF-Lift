import {
  STRENGTHLOG_BODY_PATHS,
  type BodyMuscleId,
} from '@/features/stats/strengthlogBodyPaths'
import { cn } from '@/lib/utils'
import { themeColor } from '@/theme/cssColor'

export type { BodyMuscleId }

interface StrengthLogBodySvgProps {
  side: 'front' | 'back'
  getMuscleFill: (muscle: BodyMuscleId) => string
  selectedMuscle: BodyMuscleId | null
  onSelectMuscle: (muscle: BodyMuscleId) => void
  className?: string
  viewBox?: string
}

export function StrengthLogBodySvg({
  side,
  getMuscleFill,
  selectedMuscle,
  onSelectMuscle,
  className,
  viewBox = '0 0 264 582',
}: StrengthLogBodySvgProps) {
  const body = STRENGTHLOG_BODY_PATHS[side]

  return (
    <svg
      viewBox={viewBox}
      className={cn('h-auto w-full select-none', className)}
      role="img"
      aria-label={
        side === 'front' ? 'Anatomie musculaire face' : 'Anatomie musculaire dos'
      }
    >
      {/* Silhouette exacte StrengthLog */}
      <path d={body.silhouette} fill={themeColor('surface-container-lowest')} />

      {/* Chaque faisceau musculaire cliquable et colorable */}
      {body.muscles.map((muscle, idx) => {
        const isSelected = selectedMuscle === muscle.id
        return (
          <path
            key={`${side}-${muscle.id}-${idx}`}
            d={muscle.d}
            fill={getMuscleFill(muscle.id)}
            stroke={isSelected ? themeColor('on-surface') : 'none'}
            strokeWidth={isSelected ? 2.8 : 0}
            strokeLinejoin="round"
            onClick={() => onSelectMuscle(muscle.id)}
            className="cursor-pointer transition-[fill,filter] duration-200 hover:brightness-110"
          />
        )
      })}
    </svg>
  )
}
