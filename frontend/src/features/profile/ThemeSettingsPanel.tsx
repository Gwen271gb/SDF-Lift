import { useMemo, useState } from 'react'
import { Check, Heart, Pipette, Play, Plus, Share2 } from 'lucide-react'
import { motion } from 'motion/react'
import { BentoBox } from '@/components/ui/BentoBox'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { IconButton } from '@/components/ui/IconButton'
import { SectionTitle } from '@/components/ui/SectionTitle'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { ToggleSwitch } from '@/components/ui/ToggleSwitch'
import { shapeMask } from '@/components/ui/MaterialShape'
import { useI18n } from '@/lib/i18n'
import { useAppData } from '@/store/AppDataContext'
import {
  buildColorScheme,
  DEFAULT_THEME,
  isHexColor,
  normalizePaletteStyle,
  SEED_PRESETS,
  springs,
  type PaletteStyle,
} from '@/theme'

/** Settings > Theme: seed color and intensity of the Material 3 palette, with a live preview. */
export function ThemeSettingsPanel() {
  const { settings, updateSettings } = useAppData()
  const { t, isEn } = useI18n()

  const style = normalizePaletteStyle(settings.themePaletteStyle)
  const isClassic = style === 'classic'
  const isDefault =
    style === DEFAULT_THEME.style && settings.themeSeedColor.toLowerCase() === DEFAULT_THEME.seed.toLowerCase()
  const seed = settings.themeSeedColor
  const isPresetSeed = SEED_PRESETS.some((p) => p.hex.toLowerCase() === seed.toLowerCase())

  // Each swatch previews the primary / secondary / tertiary its seed produces.
  const swatches = useMemo(
    () =>
      SEED_PRESETS.map((preset) => {
        const colors = buildColorScheme({ seed: preset.hex, style: isClassic ? DEFAULT_THEME.style : style })
        return {
          ...preset,
          primary: colors['primary'],
          secondary: colors['secondary-container'],
          tertiary: colors['tertiary'],
        }
      }),
    [style],
  )

  return (
    <div className="space-y-5">
      <ThemePreview />

      {/* Classic (original black look) or Material You (palette from a seed) */}
      <section className="space-y-2">
        <SectionTitle>{t('Thème', 'Theme')}</SectionTitle>
        <BentoBox span={2} className="space-y-3">
          <SegmentedControl<'classic' | 'material'>
            value={isClassic ? 'classic' : 'material'}
            onChange={(val) =>
              updateSettings({
                themePaletteStyle: val === 'classic' ? 'classic' : DEFAULT_THEME.style,
              })
            }
            options={[
              { value: 'classic', label: t('Classique', 'Classic') },
              { value: 'material', label: 'Material You' },
            ]}
          />
          <p className="text-body-medium text-on-surface-variant">
            {isClassic
              ? t('Le look d’origine de l’app : noir, gris et blanc.', 'The app’s original look: black, grey and white.')
              : t('Toute la palette est générée à partir d’une couleur.', 'The whole palette is generated from one color.')}
          </p>
          {!isDefault && (
            <Button
              size="sm"
              variant="tonal"
              onClick={() => updateSettings({ themeSeedColor: DEFAULT_THEME.seed, themePaletteStyle: DEFAULT_THEME.style })}
            >
              {t('Réinitialiser le thème', 'Reset theme')}
            </Button>
          )}
        </BentoBox>
      </section>

      {!isClassic && (
      <>
      <section className="space-y-2">
        <SectionTitle>{t('Couleur de base', 'Seed color')}</SectionTitle>
        <BentoBox span={2} className="space-y-4">
          <p className="text-body-medium text-on-surface-variant">
            {t(
              'Toute la palette (fonds, boutons, accents) est générée à partir de cette couleur, comme Material You sur Android.',
              'The whole palette (surfaces, buttons, accents) is generated from this color, like Material You on Android.',
            )}
          </p>
          <div className="grid grid-cols-5 gap-x-2 gap-y-3">
            {swatches.map((swatch) => {
              const active = swatch.hex.toLowerCase() === seed.toLowerCase()
              const label = isEn ? swatch.labelEn : swatch.label
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => updateSettings({ themeSeedColor: swatch.hex })}
                  aria-label={label}
                  aria-pressed={active}
                  className="flex flex-col items-center gap-1.5"
                >
                  {/* Expressive: the selected swatch becomes a rotating cookie shape */}
                  <motion.span
                    initial={false}
                    animate={{ rotate: active ? 20 : 0, scale: active ? 1.08 : 1 }}
                    transition={springs.defaultSpatial}
                    style={shapeMask(active ? 'cookie9' : 'circle')}
                    className="relative grid h-14 w-14 grid-cols-2 grid-rows-2 overflow-hidden"
                  >
                    <span className="col-span-2" style={{ backgroundColor: swatch.primary }} />
                    <span style={{ backgroundColor: swatch.secondary }} />
                    <span style={{ backgroundColor: swatch.tertiary }} />
                    {active && (
                      <motion.span
                        initial={false}
                        animate={{ rotate: -20 }}
                        className="absolute inset-0 flex items-center justify-center"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-inverse-surface">
                          <Check className="h-3.5 w-3.5 text-inverse-on-surface" strokeWidth={3} />
                        </span>
                      </motion.span>
                    )}
                  </motion.span>
                  <span className="max-w-full truncate text-label-small text-on-surface-variant">
                    {label}
                  </span>
                </button>
              )
            })}
          </div>

          <label className="state-layer flex cursor-pointer items-center justify-between gap-3 rounded-m3-large bg-surface-container-high px-4 py-3">
            <span className="flex items-center gap-3 text-body-large text-on-surface">
              <Pipette className="h-5 w-5 text-on-surface-variant" />
              {t('Couleur personnalisée', 'Custom color')}
            </span>
            <span className="flex items-center gap-2">
              {!isPresetSeed && (
                <span className="text-label-large uppercase tabular-nums text-on-surface-variant">
                  {seed}
                </span>
              )}
              <span
                className="h-7 w-7 rounded-full ring-2 ring-outline ring-offset-2 ring-offset-surface-container-high"
                style={{ backgroundColor: isHexColor(seed) ? seed : undefined }}
              />
            </span>
            <input
              type="color"
              value={isHexColor(seed) ? seed : SEED_PRESETS[0].hex}
              onChange={(e) => updateSettings({ themeSeedColor: e.target.value })}
              className="sr-only"
            />
          </label>
        </BentoBox>
      </section>

      <section className="space-y-2">
        <SectionTitle>{t('Intensité des couleurs', 'Color intensity')}</SectionTitle>
        <BentoBox span={2} className="space-y-3">
          <SegmentedControl<PaletteStyle>
            value={isClassic ? DEFAULT_THEME.style : style}
            onChange={(val) => updateSettings({ themePaletteStyle: val })}
            options={[
              { value: 'tonal', label: t('Doux', 'Soft') },
              { value: 'vibrant', label: t('Vif', 'Vibrant') },
              { value: 'expressive', label: t('Expressif', 'Expressive') },
            ]}
          />
          <p className="text-body-medium text-on-surface-variant">
            {style === 'tonal'
              ? t('Teintes calmes et fonds presque neutres, le style par défaut de Material You.', 'Calm tints and near-neutral surfaces: the Material You default.')
              : style === 'vibrant'
                ? t('Couleurs saturées et fonds teintés.', 'Saturated colors and tinted surfaces.')
                : t('Accents qui jouent avec des teintes voisines, plus audacieux.', 'Bolder accents that play with neighboring hues.')}
          </p>
        </BentoBox>
      </section>
      </>
      )}

      <p className="px-1 text-body-small text-on-surface-variant">
        {t(
          'Mode sombre uniquement pour le moment. Les couleurs des séances et des graphiques restent inchangées pour garder tes repères.',
          'Dark mode only for now. Workout and chart colors stay the same so your visual cues are kept.',
        )}
      </p>
    </div>
  )
}

/** Live preview of the main components with the current palette. */
function ThemePreview() {
  const { t } = useI18n()
  const [chip, setChip] = useState(true)
  const [on, setOn] = useState(true)
  const [fav, setFav] = useState(false)
  return (
    <BentoBox span={2} className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-title-medium text-on-surface">{t('Aperçu', 'Preview')}</p>
          <p className="text-body-small text-on-surface-variant">
            {t('Appuie sur les éléments', 'Tap the elements')}
          </p>
        </div>
        <ToggleSwitch checked={on} onChange={setOn} ariaLabel={t('Exemple', 'Example')} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button icon={Play}>{t('Démarrer', 'Start')}</Button>
        <Button variant="tonal">{t('Modèle', 'Template')}</Button>
        <Button variant="outlined">{t('Annuler', 'Cancel')}</Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Chip selected={chip} onClick={() => setChip((v) => !v)}>
          {t('Pectoraux', 'Chest')}
        </Chip>
        <Chip selected={!chip} onClick={() => setChip((v) => !v)}>
          {t('Dos', 'Back')}
        </Chip>
        <div className="ml-auto flex items-center gap-1.5">
          <IconButton icon={Share2} label={t('Partager', 'Share')} variant="tonal" />
          <IconButton
            icon={Heart}
            label={t('Favori', 'Favorite')}
            variant="surface"
            selected={fav}
            onClick={() => setFav((v) => !v)}
          />
          <IconButton icon={Plus} label={t('Ajouter', 'Add')} variant="filled" />
        </div>
      </div>
    </BentoBox>
  )
}
