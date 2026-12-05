import { motion, type HTMLMotionProps } from 'motion/react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { IconButtonSmall, IconButtonXSmall } from '@/theme/m3/tokens.generated'
import { usePressShape } from '@/components/ui/pressShape'

/**
 * M3 icon button styles.
 * - standard: icon only, no container (toolbars, inline actions)
 * - surface: neutral container (navigation, sheet close)
 * - tonal: secondary container
 * - filled: primary container color (main action)
 * - outlined: outline only
 * - error / success: destructive / positive actions
 */
export type IconButtonVariant =
  | 'standard'
  | 'surface'
  | 'tonal'
  | 'filled'
  | 'outlined'
  | 'error'
  | 'success'
/** xs = 24px (dense rows), sm = 32px (M3 XSmall), md = 40px (M3 Small), lg = 48px. */
export type IconButtonSize = 'xs' | 'sm' | 'md' | 'lg'

const VARIANT: Record<IconButtonVariant, string> = {
  standard: 'text-on-surface-variant',
  surface: 'bg-surface-container-highest text-on-surface',
  tonal: 'bg-secondary-container text-on-secondary-container',
  filled: 'bg-primary text-on-primary',
  outlined: 'border border-outline-variant text-on-surface-variant',
  error: 'bg-error-container text-on-error-container',
  success: 'bg-success-container text-on-success-container',
}

/** Toggle state colors (M3 "selected" icon buttons). */
const SELECTED: Record<IconButtonVariant, string> = {
  standard: 'text-primary',
  surface: 'bg-primary text-on-primary',
  tonal: 'bg-secondary text-on-secondary',
  filled: 'bg-primary text-on-primary',
  outlined: 'border-transparent bg-inverse-surface text-inverse-on-surface',
  error: 'bg-error text-on-error',
  success: 'bg-success text-on-success',
}

const SIZE: Record<IconButtonSize, { px: number; box: string; icon: string }> = {
  xs: { px: 24, box: 'h-6 w-6', icon: 'h-3.5 w-3.5' },
  sm: { px: IconButtonXSmall.ContainerHeight, box: 'h-8 w-8', icon: 'h-[18px] w-[18px]' },
  md: { px: IconButtonSmall.ContainerHeight, box: 'h-10 w-10', icon: 'h-5 w-5' },
  lg: { px: 48, box: 'h-12 w-12', icon: 'h-6 w-6' },
}

export interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  icon: LucideIcon
  /** Accessible name (also used as tooltip). */
  label: string
  variant?: IconButtonVariant
  size?: IconButtonSize
  /** Toggle icon buttons: selected state (rounder → squarer shape and filled colors). */
  selected?: boolean
  iconClassName?: string
}

/** Material 3 Expressive icon button: round, morphs to a rounded square when pressed. */
export function IconButton({
  icon: Icon,
  label,
  variant = 'surface',
  size = 'md',
  selected,
  iconClassName,
  className,
  type = 'button',
  disabled,
  ...props
}: IconButtonProps) {
  const s = SIZE[size]
  const tokens = size === 'md' || size === 'lg' ? IconButtonSmall : IconButtonXSmall
  const shape = usePressShape({
    height: s.px,
    rest: selected ? tokens.SelectedContainerShapeRound : tokens.ContainerShapeRound,
    pressed: tokens.PressedContainerShape,
    disabled: !!disabled,
  })
  return (
    <motion.button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={selected}
      disabled={disabled}
      {...shape}
      className={cn(
        'state-layer flex shrink-0 items-center justify-center select-none',
        'disabled:cursor-not-allowed disabled:opacity-[0.38]',
        s.box,
        selected ? SELECTED[variant] : VARIANT[variant],
        className,
      )}
      {...props}
    >
      <Icon className={cn(s.icon, iconClassName)} />
    </motion.button>
  )
}
