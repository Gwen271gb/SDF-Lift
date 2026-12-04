# SDF Lift

Application mobile-first de suivi d'entraînement de musculation, pensée **100 % hors-ligne d'abord** (toutes tes données restent sur ton téléphone dans `localStorage`), avec synchronisation optionnelle entre amis sur un serveur auto-hébergé.

- Catalogue de **398 exercices** (recherche bilingue FR/EN) + exercices personnalisés
- Séances actives, supersets, rampe d'échauffement auto, chrono de repos par exercice, surcharge progressive
- Programmes, historique, statistiques, PRs et calculateurs (1RM, disques, RPE, DOTS, TDEE)
- Interface bilingue **Français / Anglais**

## Aperçu

<!-- Remplace ce bloc par tes captures d'écran (ex. docs/screenshots/home.png) -->
| Accueil | Séance active | Statistiques |
| :---: | :---: | :---: |
| *Capture à ajouter* | *Capture à ajouter* | *Capture à ajouter* |

## Installer sur Android (APK)

Aucun store nécessaire : télécharge directement le dernier APK depuis la page **[Releases](https://github.com/Gwen271gb/SDF-Lift/releases)**.

1. Sur ton téléphone Android, télécharge le fichier `SDF-Lift-vX.Y.Z.apk` depuis la dernière release.
2. Ouvre le fichier téléchargé. Si Android le demande, active **« Autoriser l'installation d'applis inconnues »** (*Install unknown apps*) pour ton navigateur ou gestionnaire de fichiers.
3. Installe et ouvre **SDF Lift** : l'app fonctionne immédiatement **hors-ligne** sans compte ni serveur.
4. *(Optionnel)* Pour synchroniser tes séances avec un serveur SDF Lift, ouvre **Profil → Se connecter** et renseigne l'adresse HTTPS du serveur.

> Pour compiler ou signer tes propres APK via GitHub Actions, consulte [docs/ANDROID.md](docs/ANDROID.md).

## Alternative PWA (iOS & Android)

Si ton serveur (ou une instance web) est en ligne en HTTPS, tu peux aussi installer la PWA directement depuis le navigateur :

- **Android (Chrome / Brave)** : menu `⋮` → *Ajouter à l'écran d'accueil* / *Installer l'application*.
- **iOS (Safari)** : bouton *Partager* → *Sur l'écran d'accueil*.

## Développement local

### Prérequis
- **Node.js 22+** (frontend)
- **Python 3.12+** (3.14 recommandé pour le backend, aligné sur `backend/Dockerfile`)

### Frontend
```bash
cd frontend
npm install
npm run dev
```
L'interface est servie sur `http://localhost:5173` (proxy `/api` vers `http://localhost:8000`).

Commandes utiles dans `frontend/` :
- `npm run typecheck` : vérification TypeScript stricte
- `npx vitest run` : tests unitaires
- `npm run build` : build de production
- `npx cap sync android` : synchroniser le build web dans le projet Android

### Backend (optionnel, pour la synchro)
```bash
cd backend
python -m venv .venv
# Linux / macOS : source .venv/bin/activate
# Windows PowerShell : .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest -q
```
Copie `.env.example` vers `.env` à la racine et remplis `JWT_SECRET` et `INVITE_CODE` avant de lancer l'API (`uvicorn app.main:app --reload`).

## Structure du projet

```text
.
├── frontend/              # React 19 + TypeScript strict + Vite + Tailwind v4 + Capacitor
│   ├── src/               # Code applicatif (features, components, store, lib, data)
│   ├── android/           # Projet Android généré par Capacitor (compilé via GitHub Actions)
│   └── scripts/           # Scripts d'audit / e2e / génération d'icônes
├── backend/               # API FastAPI + SQLite + Alembic (synchro et comptes)
├── deploy/                # Fichiers Caddy, Docker et scripts Raspberry Pi
├── docs/                  # Documentation technique (dont docs/ANDROID.md)
├── .github/workflows/     # CI et build automatique de l'APK Android
├── DEPLOY.md              # Guide complet d'auto-hébergement (Raspberry Pi + Docker)
└── CONTRIBUTING.md        # Guide de contribution
```

## Auto-hébergement

Tu veux héberger le serveur de synchro chez toi (ex. sur un Raspberry Pi avec Docker et Cloudflare Tunnel) ? Suis le guide pas à pas dans **[DEPLOY.md](DEPLOY.md)**.

## Contribuer

Les contributions sont les bienvenues ! Consulte [CONTRIBUTING.md](CONTRIBUTING.md) avant d'ouvrir une Pull Request.

## Licence

[MIT](LICENSE) © Gwen271gb
