import { useEffect, useState } from 'react'
import { Play, Stethoscope } from 'lucide-react'
import { BentoBox } from '@/components/ui/BentoBox'
import { ListRow } from '@/components/ui/ListRow'
import { SectionTitle } from '@/components/ui/SectionTitle'
import {
  HAPTIC_DIAGNOSTIC_TESTS,
  hapticDeviceSummary,
  isNativeHaptics,
  runHapticDiagnostic,
} from '../../../../src/lib/hapticDiagnostics'
import { useI18n } from '@/lib/i18n'

/** Settings > Haptic feedback > Diagnostic: one row per Android vibration API. */
export function HapticDiagnosticsPanel() {
  const { t } = useI18n()
  const [device, setDevice] = useState('')
  const [results, setResults] = useState<Record<string, string>>({})

  useEffect(() => {
    void hapticDeviceSummary().then(setDevice)
  }, [])

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Diagnostic', 'Diagnostic')}</SectionTitle>
      <p className="px-1 text-[11px] text-zinc-500">
        {isNativeHaptics
          ? t(
              'Touche chaque ligne et note les codes (A1, C2…) qui vibrent vraiment.',
              'Tap each row and note the codes (A1, C2…) that really vibrate.',
            )
          : t('Disponible seulement dans l’app Android.', 'Only available in the Android app.')}
      </p>
      {device && (
        <p className="flex items-center gap-2 px-1 text-[11px] text-zinc-500">
          <Stethoscope className="h-3.5 w-3.5 shrink-0" />
          {device}
        </p>
      )}
      {/* rows are data-haptic none: only the tested method may vibrate */}
      <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
        {HAPTIC_DIAGNOSTIC_TESTS.map((test) => (
          <ListRow
            key={test.id}
            data-haptic="none"
            disabled={!isNativeHaptics}
            label={`${test.code} · ${t(test.fr, test.en)}`}
            description={results[test.id]}
            trailing={<Play className="h-4 w-4 shrink-0 text-zinc-300" />}
            onClick={async () => {
              const err = await runHapticDiagnostic(test)
              setResults((r) => ({
                ...r,
                [test.id]: err ?? t('Appel réussi — as-tu senti quelque chose ?', 'Call succeeded — did you feel it?'),
              }))
            }}
          />
        ))}
      </BentoBox>
    </section>
  )
}
