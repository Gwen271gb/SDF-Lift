# Contribuer à SDF Lift

Merci de vouloir contribuer à **SDF Lift** ! Voici le flux recommandé et les conventions du projet.

## Flux Git (Fork → Branche → Pull Request)

1. **Fork** le dépôt sur GitHub puis clone ton fork :
   ```bash
   git clone https://github.com/<ton-compte>/SDF-Lift.git
   cd SDF-Lift
   ```
2. **Crée une branche** dédiée depuis `main` :
   ```bash
   git checkout -b feat/ma-fonctionnalite
   # ou fix/mon-correctif
   ```
3. **Développe** tes changements en gardant des commits clairs et ciblés.
4. **Vérifie** que tous les contrôles passent localement (voir ci-dessous).
5. **Pousse** ta branche sur ton fork et ouvre une **Pull Request** vers `main` en remplissant le modèle de PR.

## Commandes à lancer avant d'ouvrir une PR

### Frontend (`frontend/`)
```bash
cd frontend
npm run typecheck
npx vitest run
npm run build
```

*(Optionnel, nécessite un navigateur Chromium local comme Brave/Chrome/Edge)* :
```bash
npm run test:e2e
```

Si tu as modifié des fichiers qui impactent l'application Android (configuration Capacitor, assets, plugins), lance aussi :
```bash
npx cap sync android
```

### Backend (`backend/`, si tu touches à l'API)
```bash
cd backend
pytest -q
```

## Conventions de code

- **TypeScript strict** : aucun `any` inutile, `npm run typecheck` (`tsc -b`) doit passer sans erreur ni variable inutilisée.
- **UI bilingue (FR par défaut + EN)** : tout texte visible par l'utilisateur doit utiliser le helper existant `t('Texte français', 'English text')` via `useI18n()`.
- **Code en anglais** : noms de fichiers, composants, fonctions, variables, types et messages d'erreur techniques en anglais.
- **Mobile-first** : conçois d'abord pour un écran mobile (`390×844`), zones tactiles confortables, respect des *safe areas* (`pt-safe` / `pb-safe`) et fonctionnement **hors-ligne d'abord**.
- **Aucun secret dans le dépôt** : ne commit jamais de `.env`, de clé API, de mot de passe ou de keystore Android (`.keystore`, `.jks`).
- **Pas de dépendance lourde inutile** : privilégie les outils déjà présents dans le projet.
