import { useI18n } from '@/lib/i18n'
import { Star } from 'lucide-react'
import { toast } from 'sonner'
import { useAppData } from '@/store/AppDataContext'
import { cn } from '@/lib/utils'
import { IconButton } from '@/components/ui/IconButton'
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
    <IconButton
      icon={Star}
      variant="tonal"
      square
      selected={pinned}
      iconClassName={cn(pinned && 'fill-current')}
      onClick={() => {
        togglePinGraph({ kind, title, subtitle, exerciseId })
        toast.success(
          pinned
            ? t('Retiré de « Mes graphiques »', 'Removed from "My graphs"')
            : t('Épinglé dans « Mes graphiques »', 'Pinned to "My graphs"'),
        )
      }}
      label={
        pinned
          ? t(`Retirer ${title} des graphiques favoris`, `Unpin ${title} from favorite graphs`)
          : t(`Épingler ${title} dans Mes graphiques`, `Pin ${title} to My graphs`)
      }
      className={className}
    />
  )
}
