import type { ReactNode } from 'react'
import { accentRoles } from '@/theme/dataColors'
import { Link2 } from 'lucide-react'
import { useI18n } from '@/lib/i18n'

const RAIL_COLORS = accentRoles

export function supersetColor(ordinal: number): string {
  return RAIL_COLORS[Math.max(0, ordinal) % RAIL_COLORS.length]
}

interface SupersetGroupProps {
  ordinal: number
  children: ReactNode
}

/** Crochet vertical coloré + libellé autour d'exercices liés en superset. */
export function SupersetGroup({ ordinal, children }: SupersetGroupProps) {
  const { t } = useI18n()
  const color = supersetColor(ordinal)
  return (
    <div
      data-superset-group
      className="relative space-y-2.5 rounded-l-[8px] border-l-[3px] pl-3"
      style={{ borderColor: color }}
    >
      <p
        className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em]"
        style={{ color }}
      >
        <Link2 className="h-3 w-3" strokeWidth={2.6} />
        {t('Superset', 'Superset')}
      </p>
      {children}
    </div>
  )
}
