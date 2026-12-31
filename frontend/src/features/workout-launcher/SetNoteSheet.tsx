import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Sheet, SheetActions, SheetHeader } from '@/components/ui/Sheet'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { useI18n } from '@/lib/i18n'

export interface SetNoteTarget {
  /** e.g. "80 kg × 8 reps" */
  setLabel: string
  note: string
  /** The comment comes back on this set in the next workouts. */
  kept: boolean
  /** Number of other sets the comment can be copied to. */
  copyCount: number
}

interface SetNoteSheetProps {
  target: SetNoteTarget | null
  onChange: (note: string) => void
  onKeptChange: (kept: boolean) => void
  onCopy: () => void
  onClose: () => void
}

/** Comment on one set of the running workout. */
export function SetNoteSheet({ target, onChange, onKeptChange, onCopy, onClose }: SetNoteSheetProps) {
  const { t } = useI18n()

  // Keeps the content while the sheet slides out (target is already null then).
  const [shown, setShown] = useState(target)
  if (
    target &&
    (target.note !== shown?.note ||
      target.setLabel !== shown.setLabel ||
      target.kept !== shown.kept ||
      target.copyCount !== shown.copyCount)
  ) {
    setShown(target)
  }
  const view = target ?? shown
  const keepLabel = t('Garder pour les prochaines séances', 'Keep for next workouts')

  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && onClose()} elevated>
      <SheetHeader
        title={t('Commentaire sur la série', 'Set comment')}
        description={view?.setLabel ?? ''}
        showDescription
      />
      <textarea
        rows={3}
        value={view?.note ?? ''}
        onChange={(e) => target && onChange(e.target.value)}
        placeholder={t('Ex: Pause en bas, tempo contrôlé…', 'E.g. Pause at the bottom, controlled tempo…')}
        aria-label={t('Commentaire sur la série', 'Set comment')}
        className="w-full resize-none rounded-m3-large bg-surface-container-highest p-4 text-body-large text-on-surface caret-primary outline-none placeholder:text-on-surface-variant/60 focus:shadow-[inset_0_0_0_2px_var(--md-sys-color-primary)]"
        autoFocus
      />
      <div className="mt-3 flex items-center justify-between gap-4 px-1">
        <span className="text-body-medium text-on-surface">{keepLabel}</span>
        <ToggleSwitch checked={view?.kept ?? false} onChange={onKeptChange} ariaLabel={keepLabel} />
      </div>
      <SheetActions className="mb-4 flex-wrap">
        {(view?.copyCount ?? 0) > 0 && (
          <Button size="md" variant="tonal" onClick={onCopy}>
            {t('Copier partout', 'Copy to all')}
          </Button>
        )}
        <Button size="md" onClick={onClose}>
          {t('Enregistrer', 'Save')}
        </Button>
      </SheetActions>
    </Sheet>
  )
}
