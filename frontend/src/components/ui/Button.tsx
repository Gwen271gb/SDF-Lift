import type { ReactNode } from 'react'
import { motion, type HTMLMotionProps } from 'motion/react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ButtonLarge, ButtonMedium, ButtonSmall, ButtonXSmall } from '@/theme/m3/tokens.generated'
import { usePressShape } from '@/components/ui/pressShape'

/**
 * M3 button styles.
 * - filled: main action (primary)
 * - tonal: secondary action (secondary container)
 * - outlined: alternative / cancel
 * - text: low-emphasis action
 * - error / success: destructive or positive confirmation
 */
export type ButtonVariant =
  | 'filled'
  | 'tonal'
  | 'container'
  | 'tertiary'
  | 'outlined'
  | 'text'
  | 'error'
  | 'success'
/** M3 Expressive sizes: xs = 32px, sm = 40px, md = 56px, lg = 96px (hero actions). */
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

const SIZE = {
  xs: { tokens: ButtonXSmall, className: 'h-8 px-3 gap-1 text-label-large', icon: 'h-4 w-4' },
  sm: { tokens: ButtonSmall, className: 'h-10 px-4 gap-2 text-label-large', icon: 'h-[18px] w-[18px]' },
  md: { tokens: ButtonMedium, className: 'h-14 px-6 gap-2 text-title-medium', icon: 'h-6 w-6' },
  lg: { tokens: ButtonLarge, className: 'h-24 px-12 gap-3 text-headline-small-emphasized', icon: 'h-8 w-8' },
} as const

const VARIANT: Record<ButtonVariant, string> = {
  filled: 'bg-primary text-on-primary',
  tonal: 'bg-secondary-container text-on-secondary-container',
  container: 'bg-primary-container text-on-primary-container',
  tertiary: 'bg-tertiary-container text-on-tertiary-container',
  outlined: 'border border-outline-variant text-on-surface-variant',
  text: 'text-primary',
  error: 'bg-error text-on-error',
  success: 'bg-success text-on-success',
}

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Stretches the button to the width of its container. */
  fullWidth?: boolean
  /** Icon shown before the label. */
  icon?: LucideIcon
  iconClassName?: string
  /** Square (rounded-rectangle) shape instead of the default pill. */
  square?: boolean
  children?: ReactNode
}

/** Material 3 Expressive button: pill that morphs to a squarer shape when pressed. */
export function Button({
  variant = 'filled',
  size = 'sm',
  fullWidth = false,
  icon: Icon,
  iconClassName,
  square = false,
  className,
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  const { tokens, className: sizeClass, icon } = SIZE[size]
  const shape = usePressShape({
    height: tokens.ContainerHeight,
    rest: square ? tokens.ContainerShapeSquare : tokens.ContainerShapeRound,
    pressed: tokens.PressedContainerShape,
    disabled: !!disabled,
  })
  return (
    <motion.button
      type={type}
      disabled={disabled}
      {...shape}
      className={cn(
        'state-layer inline-flex shrink-0 items-center justify-center whitespace-nowrap select-none',
        'disabled:cursor-not-allowed disabled:opacity-[0.38]',
        sizeClass,
        VARIANT[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {Icon && <Icon className={cn(icon, 'shrink-0', iconClassName)} />}
      {children}
    </motion.button>
  )
}
