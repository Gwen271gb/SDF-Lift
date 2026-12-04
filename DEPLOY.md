# Déploiement sur Raspberry Pi (guide pas à pas)

Résultat : l'app tourne sur ton Pi (Docker), accessible sur le réseau local (`http://IP_DU_PI:8080`) et, en option, depuis Internet en HTTPS via Cloudflare Tunnel (sans ouvrir de port sur la box).

## 0. Prérequis
- Raspberry Pi 64 bits (Raspberry Pi OS 64-bit), accès SSH, connexion Internet.
- Docker + Compose v2 :
  ```bash
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker $USER   # puis déconnecte-toi / reconnecte-toi
  docker compose version          # doit afficher une version
  ```
- Aucun Node.js requis sur le Pi : le frontend est compilé dans Docker.

## 1. Copier le projet sur le Pi
Option A (git, si le dépôt a un remote) :
```bash
git clone <URL_DU_DEPOT> sdf-lift && cd sdf-lift
```
Option B (depuis ton PC Windows, sans `node_modules`) :
```powershell
scp -r "<dossier-du-projet>" pi@IP_DU_PI:~/sdf-lift
```
(Supprime avant `frontend/node_modules` et `backend/.venv` pour aller plus vite.)

## 2. Préparer la configuration
```bash
cd ~/sdf-lift
bash deploy/install-pi.sh   # crée .env avec un JWT_SECRET généré
nano .env                   # change INVITE_CODE (code à donner à tes amis)
```
Ne partage jamais `.env` et ne le commit pas.

## 3. Premier lancement
```bash
docker compose up -d --build
```
La première fois, compter 5 à 15 minutes (compilation du frontend + backend). Vérifier :
```bash
docker compose ps
curl http://localhost:8080/api/health   # {"status":"ok"}
```
Ouvre `http://IP_DU_PI:8080` sur ton téléphone (même Wi-Fi).

## 4. Créer ton compte
Dans l'app, écran d'inscription : choisis un nom d'utilisateur, un mot de passe (8+ caractères) et saisis le `INVITE_CODE` de ton `.env`. Fais pareil pour chaque ami.

## 5. Accès depuis Internet : Cloudflare Tunnel (optionnel)
1. Il te faut un compte Cloudflare gratuit et un nom de domaine ajouté à Cloudflare.
2. Dashboard Cloudflare, **Zero Trust** puis **Networks** puis **Tunnels** puis **Create a tunnel** (type Cloudflared). Donne un nom.
3. Copie le **token** affiché (longue chaîne après `--token`).
4. Dans l'onglet **Public Hostname** : sous-domaine (ex. `lift.tondomaine.fr`), service `HTTP`, URL `web:80`.
5. Sur le Pi, mets le token dans `.env` : `TUNNEL_TOKEN=...`
6. Lance :
   ```bash
   docker compose --profile tunnel up -d
   ```
7. Ouvre `https://lift.tondomaine.fr` ; sur le téléphone, "Ajouter à l'écran d'accueil" pour installer la PWA.

Pour arrêter le tunnel : `docker compose --profile tunnel stop cloudflared`.

## 5 bis. Synchronisation depuis l'APK Android (Capacitor)
L'application Android (Capacitor) tourne dans une WebView dont l'origine est `https://localhost`. Pour que l'APK puisse se connecter et synchroniser avec ton serveur :
1. Ajoute `https://localhost` dans `CORS_ORIGINS` dans `.env` :
   ```env
   CORS_ORIGINS=https://localhost
   ```
   (ou sépare plusieurs origines par des virgules, ex. `CORS_ORIGINS=http://localhost:5173,https://localhost`).
2. Redémarre l'API pour appliquer la variable :
   ```bash
   docker compose up -d api
   ```
3. Dans l'APK, ouvre **Profil → Se connecter** et renseigne l'URL HTTPS de ton serveur (ex. `https://lift.tondomaine.fr`).

> Recommandé : expose ton serveur en **HTTPS** (ex. via le Cloudflare Tunnel ci-dessus) pour la synchro depuis l'APK.

## 6. Sauvegardes automatiques
Toute la base est un seul fichier (`./data/sdf_lift.db`). Sauvegarde manuelle :
```bash
bash deploy/backup.sh          # -> ./backups/sdf_lift-AAAAMMJJ-HHMMSS.db.gz
```
Chaque nuit à 3h30 (garde 14 jours) : `crontab -e` puis ajoute
```
30 3 * * * /home/pi/sdf-lift/deploy/backup.sh >> /home/pi/sdf-lift/backups/backup.log 2>&1
```
(adapte le chemin). Variables : `BACKUP_DIR=/mnt/usb/backups` pour changer le dossier, `KEEP_DAYS=30` pour la durée. Copie de temps en temps les sauvegardes hors du Pi (clé USB, PC).

Restauration : `docker compose stop api`, décompresse (`gunzip`) le fichier choisi vers `data/sdf_lift.db`, puis `docker compose start api`.

## 7. Mettre à jour
```bash
cd ~/sdf-lift
git pull
docker compose up -d --build
```
Les migrations de base de données s'appliquent automatiquement au démarrage de l'API. Fais une sauvegarde avant une mise à jour importante.

## 8. Administration (CLI)
```bash
docker compose exec api python -m app.cli list-users
docker compose exec api python -m app.cli reset-password <utilisateur>   # affiche un mot de passe temporaire
docker compose exec api python -m app.cli delete-user <utilisateur> --yes  # supprime le compte et ses données
```
Après un reset, l'utilisateur se connecte avec le mot de passe temporaire puis le change dans l'app.

## 9. Dépannage
- **`docker: permission denied`** : `sudo usermod -aG docker $USER` puis reconnecte-toi.
- **L'API redémarre en boucle** : `docker compose logs api`. Souvent `JWT_SECRET` (32 caractères minimum, hors valeur par défaut) ou `INVITE_CODE` manquant / encore à `change-me` dans `.env`.
- **Page blanche / vieille version** : recharge en forçant le cache (ou ferme/rouvre la PWA) ; le service worker met à jour au lancement suivant.
- **`/api/...` renvoie 502** : l'API n'est pas prête, regarde `docker compose ps` et les logs.
- **Build très lent ou "out of memory"** : ajoute du swap (`sudo dphys-swapfile swapoff`, édite `/etc/dphys-swapfile` avec `CONF_SWAPSIZE=1024`, puis `sudo dphys-swapfile setup && sudo dphys-swapfile swapon`).
- **Le tunnel ne se connecte pas** : `docker compose --profile tunnel logs cloudflared`; vérifie le token et que le Public Hostname pointe vers `web:80`.
- **Logs généraux** : `docker compose logs -f`.
