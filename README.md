# Carnet Hebdo

Le journal d’annonces et de bons plans au Congo-Brazzaville.

## Démarrer

Prérequis : **Node.js 22.23 ou plus récent** (module `node:sqlite`).

```bash
npm install
cp .env.example .env     # puis adapter les valeurs
npm run dev              # http://localhost:4321
```

Au premier lancement, la base `data/carnet-hebdo.sqlite` est créée avec :
- les villes et catégories de la charte (modifiables dans `/admin`) ;
- un compte administrateur (`ADMIN_EMAIL` / `ADMIN_PASSWORD` du fichier `.env`) ;
- en développement, quelques annonces et bons plans **fictifs** et des comptes de démonstration
  (`awa.demo@carnethebdo.test`, mot de passe `DEMO_PASSWORD`).

Pour repartir de zéro : arrêter le serveur et supprimer le dossier `data/`.

## Production

```bash
npm run build
npm run start            # écoute sur HOST/PORT (par défaut localhost:4321)
```

Définir en variables d’environnement : `SITE_URL` (au moment du build), `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
`DATA_DIR` (dossier persistant et sauvegardé), `MODERATION_A_PRIORI`, et `HOST=0.0.0.0` / `PORT` selon l’hébergeur.
Le dossier `DATA_DIR` contient la base et les photos : il doit être **persistant** et **sauvegardé**.

## Vérifications

```bash
npm run astro check
npm run build
```
