import { useI18n } from '@/lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Share2, Sparkles, X } from 'lucide-react'
import { toast } from 'sonner'
import { Drawer } from 'vaul'
import { AppDrawerPortal } from '@/components/layout/AppDrawerPortal'
import { getWorkoutColor } from '@/data/workoutColors'
import {
  computeMuscleBreakdown,
  computeWorkoutHighlights,
  computeWorkoutTotals,
  formatDurationMinutes,
} from '@/lib/statsEngine'
import { formatFrenchNumber } from '@/lib/utils'
import { useAppData } from '@/store/AppDataContext'
import type { LoggedWorkout } from '@/types/workout'

interface ShareWorkoutCardDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  workout: LoggedWorkout
}

export function ShareWorkoutCardDrawer({
  open,
  onOpenChange,
  workout,
}: ShareWorkoutCardDrawerProps) {
  const { logs } = useAppData()
  const { t, isEn, locale } = useI18n()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const colorMeta = getWorkoutColor(workout.colorId)
  const totals = useMemo(() => computeWorkoutTotals(workout), [workout])
  const highlights = useMemo(
    () => computeWorkoutHighlights(workout, logs),
    [workout, logs],
  )
  const muscles = useMemo(
    () => computeMuscleBreakdown([workout]).slice(0, 6),
    [workout],
  )

  useEffect(() => {
    if (!open) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const W = 780
    const H = 1040
    canvas.width = W
    canvas.height = H

    // Fond AMOLED + Halo subtil couleur séance
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, W, H)

    const glow = ctx.createRadialGradient(140, 140, 20, 140, 140, 420)
    glow.addColorStop(0, `${colorMeta.hex}33`)
    glow.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)

    // Carte Bento principale
    const pad = 42
    const cardW = W - pad * 2
    const cardH = H - pad * 2
    ctx.fillStyle = '#141418'
    ctx.beginPath()
    ctx.roundRect(pad, pad, cardW, cardH, 38)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.1)'
    ctx.lineWidth = 2
    ctx.stroke()

    // Barre latérale couleur
    ctx.fillStyle = colorMeta.hex
    ctx.beginPath()
    ctx.roundRect(pad, pad + 44, 10, 130, [0, 8, 8, 0])
    ctx.fill()

    // Marque SDF Lift
    ctx.fillStyle = '#71717a'
    ctx.font = '600 22px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
    ctx.fillText(isEn ? 'SDF LIFT · WORKOUT SUMMARY' : 'SDF LIFT · RÉSUMÉ DE SÉANCE', pad + 38, pad + 68)

    // Titre séance
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 42px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
    ctx.fillText(workout.title.slice(0, 28), pad + 38, pad + 124)

    // Date & durée
    const dateStr = new Date(workout.startedAt).toLocaleDateString(locale, {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
    ctx.fillStyle = '#a1a1aa'
    ctx.font = '500 24px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
    ctx.fillText(
      `${dateStr.charAt(0).toUpperCase() + dateStr.slice(1)} · ${formatDurationMinutes(totals.durationMinutes)}`,
      pad + 38,
      pad + 168,
    )

    // Grille 6 KPIs Bento
    const kpis = [
      {
        label: isEn ? 'TOTAL VOLUME' : 'VOLUME TOTAL',
        val: `${formatFrenchNumber(totals.liftedKg)} kg`,
      },
      { label: isEn ? 'HEAVIEST' : 'PLUS LOURD', val: `${totals.heaviestKg} kg` },
      { label: isEn ? 'EXERCISES' : 'EXERCICES', val: `${totals.exercisesCount}` },
      { label: isEn ? 'SETS' : 'SÉRIES', val: `${totals.sets}` },
      { label: isEn ? 'REPS' : 'RÉPÉTITIONS', val: `${totals.reps}` },
      { label: isEn ? 'AVG / REP' : 'MOYENNE / REP', val: `${totals.averageWeightKg} kg` },
    ]

    const gridTop = pad + 220
    const boxW = (cardW - 76 - 20) / 2
    const boxH = 112

    kpis.forEach((k, idx) => {
      const col = idx % 2
      const row = Math.floor(idx / 2)
      const x = pad + 38 + col * (boxW + 20)
      const y = gridTop + row * (boxH + 18)

      ctx.fillStyle = 'rgba(0,0,0,0.45)'
      ctx.beginPath()
      ctx.roundRect(x, y, boxW, boxH, 22)
      ctx.fill()

      ctx.fillStyle = '#71717a'
      ctx.font = '600 18px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
      ctx.fillText(k.label, x + 24, y + 40)

      ctx.fillStyle = '#ffffff'
      ctx.font = '700 34px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
      ctx.fillText(k.val, x + 24, y + 86)
    })

    // Muscles sollicités
    let cursorY = gridTop + 3 * (boxH + 18) + 38
    ctx.fillStyle = '#a1a1aa'
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
    ctx.fillText(isEn ? 'MUSCLES WORKED' : 'MUSCLES SOLLICITÉS', pad + 38, cursorY)
    cursorY += 26

    let pillX = pad + 38
    muscles.forEach((m) => {
      const txt = `${m.label} (${m.primarySets + m.secondarySets} ${isEn ? 'sets' : 's.'})`
      ctx.font = '600 20px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
      const w = ctx.measureText(txt).width + 32
      if (pillX + w > pad + cardW - 38) {
        pillX = pad + 38
        cursorY += 46
      }
      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      ctx.beginPath()
      ctx.roundRect(pillX, cursorY, w, 36, 18)
      ctx.fill()
      ctx.fillStyle = '#f4f4f5'
      ctx.fillText(txt, pillX + 16, cursorY + 25)
      pillX += w + 12
    })

    // PRs / Highlights
    if (highlights.length > 0) {
      cursorY += 74
      ctx.fillStyle = '#fb7185'
      ctx.font = '700 22px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
      ctx.fillText(isEn ? "TODAY'S RECORDS (PR)" : 'RECORDS DU JOUR (PR)', pad + 38, cursorY)
      cursorY += 32

      highlights.slice(0, 3).forEach((pr) => {
        ctx.fillStyle = '#ffffff'
        ctx.font = '600 22px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
        ctx.fillText(
          `• ${pr.exerciseName} — ${pr.valueLabel}`,
          pad + 38,
          cursorY,
        )
        cursorY += 34
      })
    }

    setPreviewUrl(canvas.toDataURL('image/png'))
  }, [open, workout, colorMeta.hex, totals, highlights, muscles, isEn, locale])

  const handleDownload = () => {
    if (!previewUrl) return
    const link = document.createElement('a')
    link.href = previewUrl
    link.download = `sdf-lift-${workout.startedAt.slice(0, 10)}.png`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(t('Image PNG téléchargée', 'PNG image downloaded'))
  }

  const handleNativeShare = async () => {
    if (!canvasRef.current) return
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current?.toBlob(resolve, 'image/png'),
      )
      if (!blob) return
      const file = new File(
        [blob],
        `sdf-lift-${workout.startedAt.slice(0, 10)}.png`,
        { type: 'image/png' },
      )
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: workout.title,
          text: t(
            `${workout.title} · ${formatFrenchNumber(totals.liftedKg)} kg soulevés`,
            `${workout.title} · ${formatFrenchNumber(totals.liftedKg)} kg lifted`,
          ),
          files: [file],
        })
      } else {
        handleDownload()
      }
    } catch {
      handleDownload()
    }
  }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <AppDrawerPortal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[min(90dvh,calc(100%-3.25rem))] max-w-md flex-col rounded-t-[30px] border-t border-white/10 bg-[#0d0d10] px-4 pt-3 pb-safe outline-none">
          <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-white/20" />
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-zinc-200" />
              <Drawer.Title className="text-[17px] font-bold text-white">
                {t('Partager le résumé', 'Share summary')}
              </Drawer.Title>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label={t('Fermer', 'Close')}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.06] text-zinc-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <Drawer.Description className="sr-only">
            {t('Aperçu de la carte PNG de séance à partager', 'Preview of the workout PNG card to share')}
          </Drawer.Description>

          <canvas ref={canvasRef} className="hidden" />

          <div className="no-scrollbar flex-1 overflow-y-auto pb-4">
            {previewUrl && (
              <img
                src={previewUrl}
                alt={t('Aperçu carte de séance', 'Workout card preview')}
                className="mx-auto w-full max-w-[300px] rounded-[24px] border border-white/10 shadow-2xl"
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 pb-4">
            <button
              type="button"
              onClick={handleDownload}
              className="flex h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] text-sm font-semibold text-white active:scale-95"
            >
              <Download className="h-4 w-4" />
              PNG
            </button>
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-black active:scale-95"
            >
              <Share2 className="h-4 w-4" />
              {t('Partager', 'Share')}
            </button>
          </div>
        </Drawer.Content>
      </AppDrawerPortal>
    </Drawer.Root>
  )
}
