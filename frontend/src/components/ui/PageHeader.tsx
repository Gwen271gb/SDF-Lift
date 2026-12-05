import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { BackPriority, useBackHandler } from '@/lib/backStack'
import { useI18n } from '@/lib/i18n'
import { markPageMotion, usePageMotionOnMount } from '@/lib/pageMotion'
import { cn } from '@/lib/utils'

export interface PageHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  /** Shows the back button when provided. */
  onBack?: () => void
  /** Accessible name of the back button (defaults to "Retour" / "Back"). */
  backLabel?: string
  /** Buttons aligned to the right. */
  actions?: ReactNode
  /** `md` for page titles, `sm` for long dynamic titles (exercise or workout names). */
  size?: 'md' | 'sm'
  className?: string
}

/** Sub-page header: back button, title, optional subtitle and actions. */
export function PageHeader({
  title,
  subtitle,
  onBack,
  backLabel,
  actions,
  size = 'md',
  className,
}: PageHeaderProps) {
  const { t } = useI18n()
  // System back (Android button, browser back) does the same as the back arrow.
  useBackHandler(Boolean(onBack), () => onBack?.(), BackPriority.page)
  usePageMotionOnMount(Boolean(onBack))
  return (
    <header className={cn('flex items-center justify-between gap-2 pt-2', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {onBack && (
          <IconButton
            icon={ArrowLeft}
            label={backLabel ?? t('Retour', 'Back')}
            onClick={() => {
              markPageMotion('back')
              onBack()
            }}
          />
        )}
        <div className="min-w-0">
          <h1
            className={cn(
              'text-on-surface',
              size === 'md' ? 'text-headline-medium-emphasized' : 'truncate text-title-large-emphasized',
            )}
          >
            {title}
          </h1>
          {subtitle && <p className="text-body-medium text-on-surface-variant">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
    </header>
  )
}
