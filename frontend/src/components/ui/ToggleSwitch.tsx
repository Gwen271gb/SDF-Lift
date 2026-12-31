import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { springs } from '@/theme'

interface ToggleSwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  ariaLabel?: string
  disabled?: boolean
}

/**
 * Material 3 switch (52×32 track). The handle grows from 16px (off) to 24px
 * (on) and to 28px while pressed, with the Expressive spatial spring.
 */
export function ToggleSwitch({ checked, onChange, ariaLabel, disabled = false }: ToggleSwitchProps) {
  const [pressed, setPressed] = useState(false)
  const handle = pressed ? 28 : checked ? 24 : 16
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      className={cn(
        'relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 transition-colors duration-m3-short-4',
        checked ? 'border-primary bg-primary' : 'border-outline bg-surface-container-highest',
        disabled && 'cursor-not-allowed opacity-[0.38]',
      )}
    >
      <motion.span
        initial={false}
        animate={{ width: handle, height: handle, x: checked ? 34 - handle / 2 : 14 - handle / 2 }}
        transition={springs.fastSpatial}
        className={cn(
          'absolute top-1/2 left-0 flex -translate-y-1/2 items-center justify-center rounded-full transition-colors duration-m3-short-4',
          checked ? 'bg-on-primary text-on-primary-container' : 'bg-outline',
        )}
      >
        {checked && <Check className="h-4 w-4 text-on-primary-container" strokeWidth={3} />}
      </motion.span>
    </button>
  )
}
