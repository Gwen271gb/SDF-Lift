import { useI18n } from '@/lib/i18n'
import { Star } from 'lucide-react'
import { toast } from 'sonner'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'
import type { PinnedGraphKind } from '@/types/workout'

interface ChartPinButtonProps {
  kind: PinnedGraphKind
  title: string
  subtitle: string
  exerciseId?: string
  className?: string
}

export function ChartPinButton({
  kind,
  title,
  subtitle,
  exerciseId,
  className,
}: ChartPinButtonProps) {
  const { isGraphPinned, togglePinGraph } = useAppData()
  const { t } = useI18n()
  const pinned = isGraphPinned(kind, exerciseId)

  return (
    <button
      type="button"
      onClick={() => {
        togglePinGraph({ kind, title, subtitle, exerciseId })
        toast.success(
          pinned
            ? t('Retiré de « Mes graphiques »', 'Removed from "My graphs"')
            : t('Épinglé dans « Mes graphiques »', 'Pinned to "My graphs"'),
        )
      }}
      aria-label={
        pinned
          ? t(`Retirer ${title} des graphiques favoris`, `Unpin ${title} from favorite graphs`)
          : t(`Épingler ${title} dans Mes graphiques`, `Pin ${title} to My graphs`)
      }
      className={cn(
        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all active:scale-90',
        pinned
          ? 'border-amber-400/40 bg-amber-400/15 text-amber-300'
          : 'border-white/[0.08] bg-black/40 text-zinc-500 hover:text-white',
        className,
      )}
    >
      <Star className={cn('h-3.5 w-3.5', pinned && 'fill-amber-300')} />
    </button>
  )
}
