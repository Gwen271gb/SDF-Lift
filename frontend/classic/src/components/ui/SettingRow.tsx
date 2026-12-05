import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { cn } from '@/lib/utils'

export interface SettingRowProps {
  label: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  /** Control shown on the right (segmented control, stepper...). */
  children?: ReactNode
  className?: string
}

/** Non-tappable row of a grouped list: icon, label, optional description and a control on the right. */
export function SettingRow({ label, description, icon: Icon, children, className }: SettingRowProps) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-4 py-3.5', className)}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && <Icon className="h-[18px] w-[18px] shrink-0 text-zinc-300" />}
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-white">{label}</p>
          {description && <p className="text-xs text-zinc-500">{description}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

export interface SwitchRowProps extends Omit<SettingRowProps, 'children'> {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Accessible name of the switch (defaults to the label when it is a string). */
  ariaLabel?: string
  disabled?: boolean
}

/** Setting row with an on/off switch. */
export function SwitchRow({ checked, onChange, ariaLabel, disabled, ...row }: SwitchRowProps) {
  return (
    <SettingRow {...row}>
      <ToggleSwitch
        checked={checked}
        onChange={onChange}
        ariaLabel={ariaLabel ?? (typeof row.label === 'string' ? row.label : undefined)}
        disabled={disabled}
      />
    </SettingRow>
  )
}
