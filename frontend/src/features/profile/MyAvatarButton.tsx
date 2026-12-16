import { useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { toast } from 'sonner'
import { MaterialShape, shapeMask } from '@/components/ui/MaterialShape'
import { imageFileToAvatar, setMyAvatar, useMyAvatar } from '@/lib/avatar'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** My avatar in the profile: tap to choose a photo (gallery or camera). */
export function MyAvatarButton({ initial }: { initial: string }) {
  const image = useMyAvatar()
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      setMyAvatar(await imageFileToAvatar(file))
    } catch {
      toast.error(t('Impossible de lire cette image', 'Could not read this image'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        data-testid="my-avatar-button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        aria-label={image ? t('Changer ma photo', 'Change my photo') : t('Ajouter une photo', 'Add a photo')}
        className={cn('relative h-20 w-20 shrink-0 rounded-full', busy && 'opacity-60')}
      >
        {image ? (
          <img
            src={image}
            alt=""
            draggable={false}
            style={shapeMask('sunny')}
            className="h-20 w-20 object-cover"
          />
        ) : (
          <MaterialShape
            shape="sunny"
            fill="fill-primary"
            rotate={12}
            className="h-20 w-20 text-display-small-emphasized text-on-primary"
          >
            {initial}
          </MaterialShape>
        )}
        <span className="absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container ring-4 ring-surface-container">
          <Camera className="h-4 w-4" />
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        data-testid="my-avatar-input"
        onChange={(e) => {
          void onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}
