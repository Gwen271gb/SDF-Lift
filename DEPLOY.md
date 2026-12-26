# Déploiement sur Raspberry Pi

Résultat : le serveur Motion tourne sur ton Pi.
- **API** (FastAPI + SQLite) dans Docker, joignable seulement en local (`127.0.0.1:8000`).
- **Caddy** installé directement sur le Pi : sert la version web et relaie `/api` vers l'API.
- Adresse sur le réseau local : `http://IP_DU_PI:8080`. HTTPS en option (domaine ou Cloudflare Tunnel).

## 0. Prérequis
- Raspberry Pi OS **64 bits** (Bookworm ou plus récent), SSH activé, connexion Internet.
- Une **IP fixe** pour le Pi : réservation DHCP dans l'interface de ta box (sinon l'adresse saisie dans l'app finira par changer).

## 1. Installation (une commande)
En SSH sur le Pi :
```bash
curl -fsSL https://raw.githubusercontent.com/Gwen271gb/SDF-Lift/main/deploy/install-pi.sh | sudo bash
```
Le script :
1. installe Docker et Caddy s'ils manquent ;
2. télécharge le code de la **dernière version publiée** dans `/opt/motion` (jamais une draft) ;
3. crée `/opt/motion/.env` : `JWT_SECRET` généré, et te **demande la clé du serveur** (16 caractères min. ; Entrée = clé générée) ;
4. compile et lance l'API (premier lancement : quelques minutes sur le Pi) ;
5. installe la version web dans `/srv/motion` (dernière release GitHub) ;
6. ajoute le site Caddy `/etc/caddy/conf.d/motion.caddy` (port 8080) et l'importe depuis `/etc/caddy/Caddyfile` sans toucher au reste ;
7. programme une sauvegarde chaque nuit à 3 h 30 et installe la commande `motion-update`.

À la fin il affiche l'adresse et la clé à saisir dans l'app. Le relancer est sans risque : `.env`, la base et tes modifications Caddy sont conservés.

## 2. Se connecter depuis l'app
Profil › Compte & synchro :
1. **Adresse** : `http://IP_DU_PI:8080` ;
2. **Clé du serveur** : celle de `SERVER_KEY` (à donner à tes amis) ;
3. **Connexion** ou **création de compte** (nom d'utilisateur + mot de passe, 8 caractères min.).

## 3. Au quotidien
| Action | Commande |
|---|---|
| Mettre à jour (sauvegarde, dernière version publiée : API + version web) | `sudo motion-update` |
| Changer la clé (déconnecte tout le monde) | Depuis l'app (panneau admin › Serveur), ou `sudo nano /opt/motion/.env` (ligne `SERVER_KEY=`), puis `sudo motion-update` |
| Voir la clé en vigueur | `cd /opt/motion && docker compose exec api python -m app.cli server-key` |
| Voir les logs de l'API | `cd /opt/motion && docker compose logs -f` |
| Logs de Caddy | `sudo journalctl -u caddy -f` |
| Lister les comptes | `cd /opt/motion && docker compose exec api python -m app.cli list-users` |
| Réinitialiser un mot de passe | `docker compose exec api python -m app.cli reset-password <utilisateur>` (affiche un mot de passe temporaire) |
| Supprimer un compte et ses données | `docker compose exec api python -m app.cli delete-user <utilisateur> --yes` |
| Donner / retirer le rôle admin | `docker compose exec api python -m app.cli make-admin <utilisateur>` / `remove-admin <utilisateur>` |
| Suspendre / réactiver un compte | `docker compose exec api python -m app.cli disable-user <utilisateur>` / `enable-user <utilisateur>` |

### Panneau d'administration (dans l'app)
Un compte admin voit **Profil › Administration** : liste des comptes (nom, nombre de séances, dernière activité — jamais le contenu des séances), réinitialisation de mot de passe (mot de passe temporaire affiché une fois, la personne est déconnectée partout), suspension / réactivation, suppression (il faut retaper le nom du compte), journal des actions et changement de la clé du serveur.

- Le rôle admin n'existe que dans la base du Pi : il se donne **uniquement** avec `make-admin` ci-dessus (accès SSH au Pi). Aucune requête de l'API ne peut le donner, et rien dans le code public ne rend quelqu'un admin.
- Ouvrir le panneau redemande le mot de passe (déverrouillage de 10 minutes, limité en nombre d'essais). Chaque action est notée dans le journal (qui, quoi, quand, adresse IP).
- On ne peut ni se suspendre ni se supprimer soi-même, et un admin ne se supprime pas depuis l'app (`remove-admin` d'abord).
- Clé changée depuis l'app : elle est gardée dans la base et reste valable après un redémarrage. Si tu modifies ensuite `SERVER_KEY` dans `.env`, c'est la valeur du `.env` qui reprend la main. Pour revenir tout de suite au `.env` : `docker compose exec api python -m app.cli server-key --reset`, puis `docker compose restart api`.

`motion-update` installe la dernière release **publiée** sur GitHub : les drafts et les commits pas encore publiés de `main` ne partent jamais sur le serveur, et il ne revient jamais à une version plus ancienne. Pour tester une branche : `sudo MOTION_BRANCH=<branche> motion-update`.

Changer la clé : les téléphones connectés reviennent à l'écran « clé du serveur » ; leurs données locales sont conservées et renvoyées après reconnexion.

## 4. Sauvegardes
Toute la base est un seul fichier : `/opt/motion/data/sdf_lift.db`.
- Automatique : chaque nuit, `/opt/motion/backups/sdf_lift-AAAAMMJJ-HHMMSS.db.gz`, gardées 14 jours (`/etc/cron.d/motion-backup`).
- Manuelle : `sudo bash /opt/motion/deploy/backup.sh`.
- Copie de temps en temps les sauvegardes hors du Pi (clé USB, PC).

Restauration :
```bash
cd /opt/motion
sudo docker compose stop api
gunzip -c backups/sdf_lift-AAAAMMJJ-HHMMSS.db.gz | sudo tee data/sdf_lift.db > /dev/null
sudo rm -f data/sdf_lift.db-wal data/sdf_lift.db-shm
sudo chown 10001:10001 data/sdf_lift.db
sudo docker compose start api
```

## 5. HTTPS (accès depuis l'extérieur)
Sur le réseau local, `http://` suffit pour l'app Android. Le HTTPS est utile pour l'utiliser hors de chez toi, et **obligatoire pour la version web sur iPhone** (mode hors-ligne et ajout à l'écran d'accueil).

### Option A : ton domaine + Caddy (ports à ouvrir)
1. Un nom de domaine (ex. `lift.mondomaine.fr`) qui pointe vers l'IP publique de ta box (enregistrement DNS A).
2. Sur la box : redirige les ports **80** et **443** vers l'IP du Pi.
3. Sur le Pi :
   ```bash
   sudo motion-update                                          # récupère le script
   sudo bash /opt/motion/deploy/enable-https.sh lift.mondomaine.fr
   ```
   Le script vérifie le DNS et les ports, ajoute le site HTTPS dans `/etc/caddy/conf.d/motion.caddy`, recharge Caddy et attend le certificat Let's Encrypt (renouvelé automatiquement ensuite).
4. Dans l'app : `https://lift.mondomaine.fr`. L'adresse locale `http://IP_DU_PI:PORT` continue de marcher.

Pas de domaine ? Un sous-domaine gratuit (ex. DuckDNS) fonctionne aussi ; si ton IP publique change, il faut un client de mise à jour DNS sur le Pi.

### Option B : Cloudflare Tunnel (aucun port à ouvrir)
1. Compte Cloudflare gratuit + domaine géré par Cloudflare.
2. Zero Trust › Networks › Tunnels › Create a tunnel (Cloudflared). Choisis Debian / arm64 et lance sur le Pi la commande d'installation affichée (`sudo cloudflared service install <token>`).
3. Public Hostname : `lift.mondomaine.fr`, service **HTTP**, URL `localhost:8080`. `cloudflared` doit tourner **sur le Pi** : l'API ne croit l'adresse du visiteur envoyée par Cloudflare (`CF-Connecting-IP`, utilisée pour limiter les essais de connexion) que pour les requêtes arrivées par `localhost`.
4. Dans l'app : `https://lift.mondomaine.fr`.

## 6. Sécurité
- **Ne publie jamais** la clé du serveur, l'adresse publique du serveur ni le fichier `.env` (captures d'écran comprises). Clé vue par quelqu'un d'autre : change-la (panneau admin › Serveur).
- Préfère le **Cloudflare Tunnel** (option B) : aucun port ouvert et l'IP de ta box reste cachée. Sur la box, ne redirige jamais le port 8080 ni le port 22 (SSH).
- Les inscriptions s'arrêtent à 100 comptes (`MAX_USERS` dans `.env`).
- Serveur installé avant l'ajout de la règle `Content-Security-Policy` : `motion-update` ne touche pas à ta config Caddy. Recopie la ligne `Content-Security-Policy` de `/opt/motion/deploy/motion.caddy` dans le bloc `header` de `/etc/caddy/conf.d/motion.caddy`, puis `sudo systemctl reload caddy`.

## 7. Dépannage
- **L'API ne démarre pas** : `cd /opt/motion && docker compose logs api`. Souvent `JWT_SECRET` trop court ou `SERVER_KEY` vide / `change-me` dans `.env`.
- **`/api/...` renvoie 502** : l'API n'est pas prête ou arrêtée (`docker compose ps`).
- **Caddy refuse de recharger** : `caddy validate --config /etc/caddy/Caddyfile` indique la ligne fautive.
- **Le port 8080 est déjà pris** : change `:8080` dans `/etc/caddy/conf.d/motion.caddy`, puis `sudo systemctl reload caddy`.
- **Page « Serveur Motion en ligne »** au lieu de l'app web : aucune release ne contient encore la version web ; `sudo motion-update` l'installera dès la prochaine.
- **Vieille version de l'app web** : ferme et rouvre la page (le service worker se met à jour au lancement suivant).
- **`docker: permission denied`** sans sudo : reconnecte-toi en SSH (l'installeur t'a ajouté au groupe `docker`).
