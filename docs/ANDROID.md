# Build & signature de l'APK Android

L'APK Android est généré automatiquement par GitHub Actions (`.github/workflows/android.yml`) : **aucun Android SDK n'est requis en local**.

## 1. Créer le keystore de signature (une seule fois)

Un keystore permet de signer tes APK Release afin que tes amis puissent installer les mises à jour par-dessus l'ancienne version sans perdre leurs données locales.

Tu as seulement besoin de `keytool` (inclus dans n'importe quel JDK Java, ex. Adoptium Temurin 21).

```bash
keytool -genkeypair -v \
  -keystore sdf-lift-release.keystore \
  -alias sdf-lift \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Sur Windows PowerShell (sur une seule ligne) :
```powershell
keytool -genkeypair -v -keystore sdf-lift-release.keystore -alias sdf-lift -keyalg RSA -keysize 2048 -validity 10000
```

> **Important :**
> - **Ne commit jamais** le fichier `.keystore` dans Git (il est ignoré par `.gitignore`).
> - **Sauvegarde-le précieusement** (coffre-fort / gestionnaire de mots de passe) avec ses mots de passe : si tu le perds, tes amis devront désinstaller l'app avant d'installer une future version.

## 2. Encoder le keystore en Base64

### Windows (PowerShell)
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("sdf-lift-release.keystore")) | Set-Clipboard
```
Le texte Base64 est copié directement dans ton presse-papiers.

### Linux / macOS (bash)
```bash
# Linux (GNU coreutils)
base64 -w 0 sdf-lift-release.keystore

# macOS
base64 -i sdf-lift-release.keystore | tr -d '\n'
```

## 3. Ajouter les 4 secrets dans GitHub

Sur ton dépôt GitHub : **Settings → Secrets and variables → Actions → New repository secret**.

Ajoute ces 4 secrets :

| Nom du secret | Valeur |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Le contenu Base64 généré à l'étape 2 |
| `ANDROID_KEYSTORE_PASSWORD` | Le mot de passe du keystore (`storePassword`) |
| `ANDROID_KEY_ALIAS` | L'alias choisi (ex. `sdf-lift`) |
| `ANDROID_KEY_PASSWORD` | Le mot de passe de la clé (`keyPassword`, souvent identique au mot de passe du keystore) |

> Si ces 4 secrets ne sont pas encore configurés, le workflow compile automatiquement un **APK Debug** (`SDF-Lift-<tag>-debug.apk`) en solution de repli, toujours installable pour tester.

## 4. Publier une release (tag `v*`)

Pour déclencher la compilation et publier automatiquement l'APK dans **GitHub Releases** :

```bash
git tag v0.1.0
git push origin v0.1.0
```

Sur Windows PowerShell :
```powershell
git tag v0.1.0; git push origin v0.1.0
```

GitHub Actions va :
1. Compiler le frontend (`npm ci`, `npm run build`) et synchroniser Capacitor (`npx cap sync android`).
2. Compiler l'APK signé (`SDF-Lift-v0.1.0.apk`).
3. Uploader l'APK en artifact de workflow **et** créer la GitHub Release correspondante avec l'APK attaché.

Tu peux aussi lancer un build de test sans tag depuis l'onglet **Actions → Android APK → Run workflow** (`workflow_dispatch`).

## 5. Synchronisation avec un serveur auto-hébergé

L'APK fonctionne entièrement hors-ligne. Si tu veux activer la synchro avec ton backend FastAPI :
- Assure-toi que `CORS_ORIGINS` dans le `.env` du serveur inclut `https://localhost` (origine de la WebView Capacitor Android) — voir [DEPLOY.md](../DEPLOY.md).
- Dans l'APK, ouvre **Profil → Se connecter** et renseigne l'URL HTTPS de ton serveur (ex. `https://lift.tondomaine.fr`).
