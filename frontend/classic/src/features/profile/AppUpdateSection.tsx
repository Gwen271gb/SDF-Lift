import { Download, ExternalLink, RefreshCw, Smartphone } from 'lucide-react'
import { toast } from 'sonner'
import { BentoBox } from '@/components/ui/BentoBox'
import { Button } from '@/components/ui/Button'
import { ListRow } from '@/components/ui/ListRow'
import { SectionTitle } from '@/components/ui/SectionTitle'
import { SettingRow, SwitchRow } from '@/components/ui/SettingRow'
import {
  checkForUpdates,
  compareVersions,
  formatTimeAgo,
  openReleasePage,
  openUpdateDownload,
  setAutoUpdateCheck,
  useAppUpdate,
} from '../../../../src/lib/appUpdate'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Settings › Updates (classic interface): new versions published as GitHub Releases. */
export function AppUpdateSection() {
  const { t, locale } = useI18n()
  const update = useAppUpdate()
  const { installedVersion, latest, updateAvailable, status, isNative } = update
  const checking = status === 'checking'

  const errorLabel = (code: string | null) =>
    code === 'rate-limited'
      ? t('GitHub limite les requêtes, réessaie plus tard', 'GitHub rate limit, try again later')
      : code === 'no-release'
        ? t('Aucune version publiée pour l’instant', 'No version published yet')
        : t('Impossible de joindre GitHub', 'Could not reach GitHub')

  const title = updateAvailable && latest
    ? t(`SDF Lift ${latest.version} disponible`, `SDF Lift ${latest.version} available`)
    : latest
      ? t(`SDF Lift ${installedVersion} est à jour`, `SDF Lift ${installedVersion} is up to date`)
      : `SDF Lift ${installedVersion}`

  const description =
    status === 'error'
      ? errorLabel(update.error)
      : [
          t(`Installée : ${installedVersion}`, `Installed: ${installedVersion}`),
          update.lastCheckedAt
            ? t(
                `vérifié ${formatTimeAgo(update.lastCheckedAt, locale)}`,
                `checked ${formatTimeAgo(update.lastCheckedAt, locale)}`,
              )
            : t('jamais vérifié', 'never checked'),
        ].join(' · ')

  const handleCheck = async () => {
    const release = await checkForUpdates()
    if (release && compareVersions(release.version, installedVersion) <= 0) {
      toast.success(t('SDF Lift est à jour', 'SDF Lift is up to date'))
    }
  }

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Mises à jour', 'Updates')}</SectionTitle>
      <BentoBox span={2} className="divide-y divide-white/[0.06] p-0">
        <SettingRow
          icon={Download}
          label={title}
          description={
            <span className={cn(status === 'error' && 'text-rose-400')}>{description}</span>
          }
        >
          {updateAvailable && isNative ? (
            <Button variant="primary" size="sm" icon={Download} onClick={() => openUpdateDownload()}>
              {t('Installer', 'Install')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              iconClassName={cn(checking && 'animate-spin')}
              disabled={checking}
              onClick={() => void handleCheck()}
            >
              {t('Vérifier', 'Check')}
            </Button>
          )}
        </SettingRow>

        {latest && (updateAvailable || !isNative) && (
          <ListRow
            icon={ExternalLink}
            label={t('Notes de version', 'Release notes')}
            value={latest.tag}
            onClick={() => openReleasePage(latest)}
          />
        )}

        {isNative ? (
          <SwitchRow
            icon={RefreshCw}
            label={t('Vérifier automatiquement', 'Check automatically')}
            description={t(
              'Au démarrage puis toutes les 12 h ; une notification par nouvelle version.',
              'At startup then every 12 h; one notification per new version.',
            )}
            checked={update.autoCheck}
            onChange={setAutoUpdateCheck}
          />
        ) : (
          <ListRow
            icon={Smartphone}
            label={t('Application Android', 'Android app')}
            description={t(
              'La version web se met à jour toute seule depuis le serveur.',
              'The web version updates itself from the server.',
            )}
            onClick={() => openReleasePage(latest)}
          />
        )}
      </BentoBox>
    </section>
  )
}

