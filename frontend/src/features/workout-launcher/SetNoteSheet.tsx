import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Sheet, SheetActions, SheetHeader } from '@/components/ui/Sheet'
import { useI18n } from '@/lib/i18n'

export interface SetNoteTarget {
  /** e.g. "80 kg × 8 reps" */
  setLabel: string
  note: string
}

interface SetNoteSheetProps {
  target: SetNoteTarget | null
  onChange: (note: string) => void
  onClose: () => void
}

/** Note of one set of the running workout. */
export function SetNoteSheet({ target, onChange, onClose }: SetNoteSheetProps) {
  const { t } = useI18n()

  // Keeps the content while the sheet slides out (target is already null then).
  const [shown, setShown] = useState(target)
  if (target && (target.note !== shown?.note || target.setLabel !== shown.setLabel)) setShown(target)
  const view = target ?? shown

  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && onClose()} elevated>
      <SheetHeader
        title={t('Note sur la série', 'Set note')}
        description={view?.setLabel ?? ''}
        showDescription
      />
      <textarea
        rows={3}
        value={view?.note ?? ''}
        onChange={(e) => target && onChange(e.target.value)}
        placeholder={t('Ex: Pause en bas, tempo contrôlé…', 'E.g. Pause at the bottom, controlled tempo…')}
        aria-label={t('Note sur la série', 'Set note')}
        className="w-full resize-none rounded-m3-large bg-surface-container-highest p-4 text-body-large text-on-surface caret-primary outline-none placeholder:text-on-surface-variant/60 focus:shadow-[inset_0_0_0_2px_var(--md-sys-color-primary)]"
        autoFocus
      />
      <SheetActions className="mb-4">
        <Button size="md" onClick={onClose}>
          {t('Enregistrer', 'Save')}
        </Button>
      </SheetActions>
    </Sheet>
  )
}