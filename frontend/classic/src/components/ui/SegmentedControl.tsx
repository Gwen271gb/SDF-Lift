import { motion } from 'motion/react'
import { cn } from '@/lib/utils'

interface SegmentedOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>
  value: T
  onChange: (value: T) => void
  layoutId: string
  className?: string
  /** 'equal' répartit en colonnes égales, 'fit' adapte chaque segment à son texte */
  sizing?: 'equal' | 'fit'
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  className,
  sizing = 'equal',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex w-full items-center rounded-[13px] border border-white/[0.07] bg-[#121216] p-1',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative z-10 whitespace-nowrap rounded-[9px] px-2.5 py-1.5 text-[12px] font-semibold transition-colors',
              sizing === 'equal' ? 'flex-1 text-center' : 'flex-auto text-center',
              active ? 'text-black' : 'text-zinc-400 hover:text-zinc-200',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute inset-0 -z-10 rounded-[9px] bg-white shadow-[0_1px_4px_rgba(0,0,0,0.35)]"
              />
            )}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
