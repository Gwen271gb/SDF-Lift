import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { MaterialShape, type MaterialShapeName } from '@/components/ui/MaterialShape'
import { Sheet, SheetHeader } from '@/components/ui/Sheet'
import { cn } from '@/lib/utils'

export interface ActionSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: ReactNode
  /** Under the title (also read by screen readers). */
  description?: ReactNode
  children: ReactNode
}

/**
 * M3 Expressive action menu as a bottom sheet: title, then the actions as a
 * segmented list of `ActionItem`s. Replaces hand-made overlay menus.
 */
export function ActionSheet({ open, onOpenChange, title, description, children }: ActionSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} elevated>
      <SheetHeader
        title={title}
        description={description ?? title}
        showDescription={Boolean(description)}
      />
      <div className="m3-list m3-list-high pb-2">{children}</div>
    </Sheet>
  )
}

export interface ActionItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: ReactNode
  description?: ReactNode
  /** Expressive shape behind the icon (default: circle). */
  shape?: MaterialShapeName
  /** Icon colors: secondary (default), primary, tertiary, success, error. */
  tone?: 'secondary' | 'primary' | 'tertiary' | 'success' | 'error'
  /** Red label for destructive actions. */
  destructive?: boolean
}

const TONE = {
  secondary: ['fill-secondary-container', 'text-on-secondary-container'],
  primary: ['fill-primary-container', 'text-on-primary-container'],
  tertiary: ['fill-tertiary-container', 'text-on-tertiary-container'],
  success: ['fill-success-container', 'text-on-success-container'],
  error: ['fill-error-container', 'text-on-error-container'],
} as const

/** One action of an `ActionSheet`: shaped icon, label and supporting text. */
export function ActionItem({
  icon: Icon,
  label,
  description,
  shape = 'circle',
  tone,
  destructive = false,
  className,
  type = 'button',
  ...props
}: ActionItemProps) {
  const [fill, text] = TONE[tone ?? (destructive ? 'error' : 'secondary')]
  return (
    <button
      type={type}
      data-haptic={destructive ? 'warning' : undefined}
      className={cn(
        'state-layer flex min-h-[72px] w-full items-center gap-4 px-4 py-3 text-left disabled:opacity-[0.38]',
        className,
      )}
      {...props}
    >
      <MaterialShape shape={shape} fill={fill} className={cn('h-10 w-10', text)}>
        <Icon className="h-5 w-5" />
      </MaterialShape>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-body-large', destructive ? 'text-error' : 'text-on-surface')}>{label}</span>
        {description && <span className="block text-body-medium text-on-surface-variant">{description}</span>}
      </span>
    </button>
  )
}
