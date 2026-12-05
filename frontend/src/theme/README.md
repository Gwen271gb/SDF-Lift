# Thème Material 3 Expressive

Tout le style de l'app passe par ce dossier : aucune couleur, taille de texte ou
arrondi ne doit être écrit en dur dans les écrans.

## Ce qu'on utilise dans les composants

| Besoin | Classes Tailwind | Exemple |
|---|---|---|
| Couleurs | rôles M3 | `bg-surface-container text-on-surface`, `bg-primary text-on-primary`, `text-error` |
| Texte | échelle typographique M3 | `text-title-medium`, `text-body-small`, `text-headline-small-emphasized` |
| Arrondis | échelle de formes M3 | `rounded-m3-small` (8px), `rounded-m3-large` (16px), `rounded-m3-extra-large` (28px) |
| Durées / courbes | mouvement M3 | `duration-m3-short-4 ease-m3-emphasized` |
| Retour au toucher | calque d'état | `state-layer` |

Couleurs « métier » qui restent fixes : catégories des séances et séries des graphiques
(ce sont des données, pas de l'interface).

Pour les valeurs en JS (graphiques, canvas, styles inline) : `themeColor('on-surface', 0.12)`
et `resolveThemeColor()` dans `cssColor.ts`. Pour les animations : `springs.fastSpatial`,
`springs.defaultEffects`… dans `motion.ts`.

## Fichiers

- `color.ts` : génère toute la palette sombre depuis une couleur de départ
  (`@material/material-color-utilities`, spec 2025 = Expressive) + couleurs
  personnalisées `success` / `warning` harmonisées. Réglable dans Paramètres → Thème.
- `motion.ts` : ressorts Expressive / Standard officiels convertis pour `motion`.
- `shape.ts` : échelle d'arrondis.
- `m3/theme.css` : branche tout ça sur Tailwind (`@theme`) + utilitaire `state-layer`.
- `m3/tokens.generated.*` : **générés**, ne pas modifier à la main.

## Régénérer les tokens

Les tokens viennent du code source officiel de Jetpack Compose Material 3
(AndroidX, licence Apache 2.0). Avec un clone (même partiel) d'AndroidX :

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/androidx/androidx.git
cd androidx && git sparse-checkout set compose/material3/material3/src/commonMain
cd <frontend>
npm run tokens:m3 -- <chemin/vers/androidx>
```

## Formes Expressive

`src/theme/shapes/` est un portage TypeScript de `androidx.graphics.shapes`
(RoundedPolygon, CornerRounding) et de `MaterialShapes` : les 35 formes
officielles (cookie4/6/7/9/12, clover4/8, sunny, flower, puffy, burst, heart…).

- `<MaterialShape shape="cookie9" fill="fill-primary">…</MaterialShape>` : forme
  derrière un contenu, qui peut tourner (`rotate`, `spin`) avec un ressort Expressive.
- `shapeMask('clover4')` : style CSS pour découper n'importe quel élément (image,
  avatar, pastille) dans une forme.
- `<WavyProgress progress={0.4} />` : indicateur de progression ondulé
  (valeurs de `LinearProgressIndicator`).
- `<SectionHeader>` : titre de section en headline emphasized + actions.
- Listes groupées : classe `m3-list` (éléments séparés de 2 px, grands coins aux extrémités).

## Interface classique

L'app contient deux interfaces qui partagent les mêmes données (même
`localStorage`, même origine) :

- **Material** : cette app (`src/`), servie à `/`.
- **Classique** : le design d'origine, figé dans `frontend/classic/` (copie de
  `src/` au commit `32eb849`, avant le thème Material 3). Il est compilé à
  part dans `public/classic/` (`npm run build:classic`, lancé par
  `npm run build`) et servi à `/classic/`.

Le choix est mémorisé dans `localStorage['sdf_lift_ui']` (`src/lib/uiVariant.ts`,
copié dans `classic/src/lib/`). Chaque interface redirige vers l'autre au
démarrage si besoin, et a un sélecteur dans Paramètres › Thème. Le service
worker de l'app Material met aussi en cache les fichiers de `/classic/`.

L'interface classique ne reçoit plus de nouveautés : on n'y corrige que ce qui
casse.
