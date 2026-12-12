import { Download, DownloadCloud, ExternalLink, RefreshCw, Smartphone } from 'lucide-react'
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
  installUpdateNow,
  openReleasePage,
  setAutoInstall,
  setAutoUpdateCheck,
  useAppUpdate,
} from '@/lib/appUpdate'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** Settings › Updates: new versions published as GitHub Releases, installed from the app. */
export function AppUpdateSection() {
  const { t, locale } = useI18n()
  const update = useAppUpdate()
  const { installedVersion, latest, updateAvailable, status, isNative, install } = update
  const checking = status === 'checking'
  const busy = install.phase === 'downloading' || install.phase === 'installing'

  const errorLabel = (code: string | null) =>
    code === 'rate-limited'
      ? t('GitHub limite les requêtes, réessaie plus tard', 'GitHub rate limit, try again later')
      : code === 'no-release'
        ? t('Aucune version publiée pour l’instant', 'No version published yet')
        : t('Impossible de joindre GitHub', 'Could not reach GitHub')

  const installErrorLabel = (code: string | null) =>
    code === 'permission-denied'
      ? t(
          'Autorise Motion à installer des applis pour mettre à jour',
          'Allow Motion to install apps to update',
        )
      : code === 'download-failed'
        ? t('Téléchargement interrompu, réessaie', 'Download interrupted, try again')
        : t(`Installation impossible (${code ?? '?'})`, `Could not install (${code ?? '?'})`)

  const title = updateAvailable && latest
    ? t(`Motion ${latest.version} disponible`, `Motion ${latest.version} available`)
    : latest
      ? t(`Motion ${installedVersion} est à jour`, `Motion ${installedVersion} is up to date`)
      : `Motion ${installedVersion}`

  const installDescription =
    updateAvailable && isNative
      ? install.phase === 'downloading'
        ? t(
            `Téléchargement… ${install.progress !== null ? Math.round(install.progress * 100) + ' %' : ''}`,
            `Downloading… ${install.progress !== null ? Math.round(install.progress * 100) + '%' : ''}`,
          )
        : install.phase === 'ready'
          ? t(
              'Prête : s’installe quand tu quittes l’app',
              'Ready: installs when you leave the app',
            )
          : install.phase === 'installing'
            ? t('Installation… l’app va redémarrer', 'Installing… the app will restart')
            : install.phase === 'error'
              ? installErrorLabel(install.error)
              : null
      : null

  const description =
    status === 'error'
      ? errorLabel(update.error)
      : (installDescription ??
        [
          t(`Installée : ${installedVersion}`, `Installed: ${installedVersion}`),
          update.lastCheckedAt
            ? t(
                `vérifié ${formatTimeAgo(update.lastCheckedAt, locale)}`,
                `checked ${formatTimeAgo(update.lastCheckedAt, locale)}`,
              )
            : t('jamais vérifié', 'never checked'),
        ].join(' · '))

  const handleCheck = async () => {
    const release = await checkForUpdates()
    if (release && compareVersions(release.version, installedVersion) <= 0) {
      toast.success(t('Motion est à jour', 'Motion is up to date'))
    }
  }

  return (
    <section className="space-y-2">
      <SectionTitle>{t('Mises à jour', 'Updates')}</SectionTitle>
      <BentoBox span={2} className="m3-list p-0">
        <SettingRow
          icon={Download}
          label={title}
          description={
            <span
              className={cn(
                (status === 'error' || (installDescription && install.phase === 'error')) && 'text-error',
              )}
            >
              {description}
            </span>
          }
        >
          {updateAvailable && isNative ? (
            <Button
              variant="filled"
              size="sm"
              icon={busy ? RefreshCw : Download}
              iconClassName={cn(busy && 'animate-spin')}
              disabled={busy}
              onClick={() => void installUpdateNow()}
            >
              {install.phase === 'ready' ? t('Maintenant', 'Now') : t('Mettre à jour', 'Update')}
            </Button>
          ) : (
            <Button
              variant="tonal"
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
          <>
            <SwitchRow
              icon={DownloadCloud}
              label={t('Installer automatiquement', 'Install automatically')}
              description={t(
                'Télécharge les nouvelles versions et les installe quand tu quittes l’app, jamais pendant une séance.',
                'Downloads new versions and installs them when you leave the app, never during a workout.',
              )}
              checked={update.autoInstall}
              onChange={setAutoInstall}
            />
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
          </>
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
