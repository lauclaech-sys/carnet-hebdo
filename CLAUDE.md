# CLAUDE.md — Carnet Hebdo

Ce fichier donne à Claude Code le contexte du projet. Lis-le avant toute modification.

## Le projet

**Carnet Hebdo** — « Le journal d’annonces et de bons plans au Congo-Brazzaville ».
Un journal en ligne où les internautes publient des **annonces** (vente, location, emploi, services…) et des **bons plans** (promotions, réductions, offres limitées).

- La consultation est **publique** ; un **compte** est nécessaire pour publier et gérer ses favoris.
- Prix affichés en **FCFA** (entiers). Dates en français, fuseau `Africa/Brazzaville`.
- Langue du site : **français**. Réponses, commentaires de code et messages de commit **en français**.
- Référence design : `Charte_graphique_Carnet_Hebdo.docx` (à la racine).

## Stack technique

- **Astro 7** en rendu serveur (`output: 'server'`, adaptateur `@astrojs/node` standalone), TypeScript strict.
- **Base de données** : SQLite via le module intégré `node:sqlite` (Node ≥ 22.23, aucune dépendance native).
- **Images** : photos téléversées optimisées avec `sharp` (WebP, 3 tailles, EXIF supprimé), servies par `/photos/[fichier]`.
- **Polices** : `@fontsource/montserrat` (titres 600/700/800) et `@fontsource/roboto` (texte 400/500/700), auto-hébergées.
- **Icônes** : `@lucide/astro` (style ligne), via le composant `src/components/ui/Icone.astro`.
- **CSS natif** avec design tokens (`src/styles/tokens.css`). Pas de framework CSS.
- **JavaScript client** : le minimum, en amélioration progressive (tout fonctionne sans JS).
- Gestionnaire de paquets : **npm**.

> Ne pas ajouter de dépendance sans expliquer pourquoi elle est nécessaire.

## Commandes

```bash
npm install          # installer les dépendances
npm run dev          # serveur de développement (http://localhost:4321)
npm run build        # build de production dans ./dist
npm run start        # lancer le build (node ./dist/server/entry.mjs)
npm run astro check  # vérification des types et des fichiers .astro
```

Avant de considérer une tâche terminée : `npm run astro check` et `npm run build` doivent passer sans erreur.

Configuration : copier `.env.example` en `.env` (voir les variables dans `astro.config.mjs` → `env.schema`).
En production, ces variables doivent être de vraies variables d’environnement.

## Structure

```
public/logo/                 logo fourni (NE PAS MODIFIER)
src/assets/                  copie du logo pour <Image /> (optimisation)
src/data/carteCongo.ts       contour du Congo (Natural Earth, domaine public) + projection
src/lib/db/schema.ts         migrations SQL (PRAGMA user_version) — AJOUTER, ne jamais modifier une migration existante
src/lib/db/seed.ts           villes, catégories, admin initial, contenus fictifs (dev)
src/lib/                     accès aux données : publications, referentiel, auth, photos, interactions, validation…
src/lib/fonctionnalites.ts   indicateurs des évolutions prévues (alertes, messagerie, mise en avant)
src/middleware.ts            session utilisateur + protection de /publier, /mon-espace, /admin
src/components/              accueil/, cards/, fiche/, liste/, publication/, layout/, ui/
src/layouts/                 BaseLayout, EspaceLayout, AdminLayout, PageTexte
src/pages/                   routes (voir ci-dessous)
data/                        base SQLite + photos (ignoré par git, DATA_DIR)
```

### Pages
- `/` accueil : carte du Congo (gauche) + module de recherche à onglets (droite) ; sur mobile la recherche passe avant la carte.
- `/annonces` catalogue (filtres catégorie, ville, prix ; tri ; pagination) · `/annonces/[slug]` fiche
- `/bons-plans` liste · `/bons-plans/[slug]` fiche
- `/publier` formulaire → `/publier/apercu/[id]` aperçu avant publication
- `/inscription`, `/connexion`, `/deconnexion` (POST)
- `/mon-espace` (publications), `/mon-espace/favoris`, `/mon-espace/profil`, `/mon-espace/publications/[id]` (modifier)
- `/admin` modération, `/admin/signalements`, `/admin/categories`, `/admin/villes`
- `/comment-ca-marche`, `/contact`, `/conditions-utilisation`, `/confidentialite`, `/404`, `/sitemap.xml`, `/robots.txt`

## Modèle de données (SQLite)

`utilisateurs`, `sessions`, `villes`, `categories`, `publications`, `photos`, `favoris`, `signalements`
+ structure prête : `alertes`, `conversations`, `conversation_participants`, `messages`, `options_mise_en_avant`, `mises_en_avant`.

- Une publication a un **type** (`annonce` | `bon_plan`), un **statut** (`brouillon`, `en_attente`, `publiee`, `refusee`, `cloturee`) et, pour un bon plan, une **date de fin facultative** (`date_fin`, contrainte CHECK).
- Les catégories ont un `usage` (`tous`, `annonce`, `bon_plan`). Villes et catégories sont **administrables** (`/admin`) ; une entrée utilisée est désactivée plutôt que supprimée.
- Les villes avec `principale = 1` et des coordonnées apparaissent sur la carte de l’accueil.

### Règles métier
- Un bon plan dont la `date_fin` est dépassée n’apparaît plus dans les listes ; sa fiche affiche « Offre expirée ».
- Tri par défaut : du plus récent au plus ancien ; les publications avec une mise en avant active remontent en tête (badge « Sponsorisé »).
- Modération a priori (`MODERATION_A_PRIORI=1`, par défaut) : une publication soumise ou modifiée passe « En attente » jusqu’à validation.
- Formatage des prix et dates centralisé dans `src/utils/format.ts`.

## Charte graphique

- **Ne jamais modifier le logo** (`public/logo/`). Seuls des redimensionnements proportionnels sont permis.
- Toutes les couleurs, polices, tailles, espacements et rayons passent **uniquement** par `src/styles/tokens.css`. Aucune couleur codée en dur dans les composants.
- Palette : jaune vif `#FFD600`, jaune soutenu `#D6A800`, jaune pâle `#FFF7CC`, noir `#151515`, blanc, fond `#F5F5F2`, texte `#252525`, texte secondaire `#626262`, bordures `#DEDEDE`, succès `#237A45`, erreur `#B42318`.
- **Texte noir sur les boutons jaunes.** Boutons arrondis 8 px (hauteur ≥ 48 px), cartes 12 px, espacements multiples de 8 px, largeur max 1200 px.

## Conventions de code

- Composants Astro en **PascalCase**, utilitaires en **camelCase**, URL et slugs en **kebab-case** sans accents.
- Props typées avec `interface Props`. Un composant = une responsabilité.
- HTML sémantique, mobile first.
- Formulaires : POST classique + redirection (PRG) et message « flash » (`src/lib/flash.ts`). Libellés visibles, erreurs sous le champ (`Champ.astro`), récapitulatif d’erreurs (`ResumeErreurs.astro`).
- Requêtes SQL uniquement paramétrées.

## Accessibilité

- Contraste WCAG AA, zones tactiles ≥ 48 px, navigation clavier complète, focus visible.
- `lang="fr"`, lien d’évitement, `aria-label` sur les boutons-icônes, `aria-current`, `aria-pressed`, onglets ARIA.

## SEO

- `<title>` unique et meta description par page ; Open Graph / Twitter Card ; JSON-LD (`WebSite`, `Offer`).
- `sitemap.xml` et `robots.txt` dynamiques. Pages privées en `noindex`.

## Évolutions prévues (ne pas développer sans demande)

Alertes de recherche, messagerie, comptes professionnels, mises en avant payantes, recherche plein texte (FTS5), application mobile, mot de passe oublié par e-mail/SMS. Les tables existent ; voir `src/lib/fonctionnalites.ts`.

## Règles de travail pour Claude Code

1. Travailler par **petites étapes** et expliquer brièvement ce qui a été fait.
2. Ne pas modifier le logo ni inventer de couleurs hors charte.
3. Ne pas ajouter de dépendance, de backend ou de service externe sans le proposer d’abord.
4. Les contenus de démonstration restent **clairement fictifs**.
5. Vérifier `npm run astro check` et `npm run build` avant de déclarer une tâche terminée.
6. En cas de doute sur un choix fonctionnel, **poser la question** plutôt que supposer.
