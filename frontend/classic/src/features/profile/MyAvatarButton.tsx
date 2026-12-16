import { useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { toast } from 'sonner'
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
        className={cn('relative h-12 w-12 shrink-0 rounded-full', busy && 'opacity-60')}
      >
        {image ? (
          <img
            src={image}
            alt=""
            draggable={false}
            className="h-12 w-12 rounded-full border border-white/10 object-cover"
          />
        ) : (
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] text-base font-bold text-white">
            {initial}
          </span>
        )}
        <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black ring-2 ring-[#141416]">
          <Camera className="h-3 w-3" />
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
