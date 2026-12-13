/**
 * Schéma de la base de données SQLite de Carnet Hebdo.
 *
 * Chaque migration est appliquée une seule fois, dans l'ordre, et la version
 * courante est mémorisée dans `PRAGMA user_version`. Pour faire évoluer la base,
 * AJOUTER une nouvelle migration à la fin du tableau (ne jamais modifier une
 * migration déjà déployée). Une migration est soit du SQL, soit une fonction.
 */
import type { DatabaseSync } from 'node:sqlite';
import { ajouterRubrique, appliquerArborescence, completerCategories, completerCategories12, completerCategories14, completerCategories15, RUBRIQUE_BEBE } from './arborescence';

export type Migration = string | ((base: DatabaseSync) => void);

export const MIGRATIONS: Migration[] = [
  /* ------------------------------------------------------------------ */
  /* 1 — Socle : utilisateurs, référentiels, publications                */
  /* ------------------------------------------------------------------ */
  `
  -- Villes (administrables). Les coordonnées placent la ville sur la carte.
  CREATE TABLE villes (
    id          INTEGER PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    nom         TEXT NOT NULL,
    departement TEXT,
    latitude    REAL,
    longitude   REAL,
    principale  INTEGER NOT NULL DEFAULT 0,   -- affichée sur la carte d'accueil
    ordre       INTEGER NOT NULL DEFAULT 0,
    active      INTEGER NOT NULL DEFAULT 1
  );

  -- Catégories (administrables). « usage » limite la catégorie à un type de publication.
  CREATE TABLE categories (
    id          INTEGER PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    nom         TEXT NOT NULL,
    description TEXT,
    usage       TEXT NOT NULL DEFAULT 'tous' CHECK (usage IN ('tous', 'annonce', 'bon_plan')),
    ordre       INTEGER NOT NULL DEFAULT 0,
    active      INTEGER NOT NULL DEFAULT 1
  );

  -- Utilisateurs. Connexion par e-mail OU téléphone.
  CREATE TABLE utilisateurs (
    id                 INTEGER PRIMARY KEY,
    nom_affiche        TEXT NOT NULL,
    email              TEXT UNIQUE COLLATE NOCASE,
    telephone          TEXT UNIQUE,
    mot_de_passe_hash  TEXT NOT NULL,
    ville_id           INTEGER REFERENCES villes(id) ON DELETE SET NULL,
    role               TEXT NOT NULL DEFAULT 'membre' CHECK (role IN ('membre', 'admin')),
    type_compte        TEXT NOT NULL DEFAULT 'particulier' CHECK (type_compte IN ('particulier', 'professionnel')),
    -- Préférences de contact par défaut (reprises dans le formulaire de publication)
    contact_telephone  INTEGER NOT NULL DEFAULT 1,
    contact_whatsapp   INTEGER NOT NULL DEFAULT 1,
    contact_email      INTEGER NOT NULL DEFAULT 0,
    whatsapp           TEXT,
    suspendu           INTEGER NOT NULL DEFAULT 0,
    cree_le            TEXT NOT NULL DEFAULT (datetime('now')),
    CHECK (email IS NOT NULL OR telephone IS NOT NULL)
  );

  -- Sessions de connexion (le jeton est stocké haché).
  CREATE TABLE sessions (
    id_hash        TEXT PRIMARY KEY,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    expire_le      TEXT NOT NULL,
    cree_le        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_sessions_utilisateur ON sessions(utilisateur_id);

  -- Publications : annonces et bons plans.
  CREATE TABLE publications (
    id               INTEGER PRIMARY KEY,
    slug             TEXT NOT NULL UNIQUE,
    type             TEXT NOT NULL CHECK (type IN ('annonce', 'bon_plan')),
    statut           TEXT NOT NULL DEFAULT 'brouillon'
                     CHECK (statut IN ('brouillon', 'en_attente', 'publiee', 'refusee', 'cloturee')),
    nature           TEXT NOT NULL DEFAULT 'offre' CHECK (nature IN ('offre', 'demande')),
    utilisateur_id   INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    categorie_id     INTEGER NOT NULL REFERENCES categories(id),
    ville_id         INTEGER NOT NULL REFERENCES villes(id),
    quartier         TEXT,
    titre            TEXT NOT NULL,
    description      TEXT NOT NULL,
    prix             INTEGER,                 -- en FCFA, entier
    prix_a_debattre  INTEGER NOT NULL DEFAULT 0,
    -- Champs propres aux bons plans
    enseigne         TEXT,                    -- commerce ou auteur de l'offre
    avantage         TEXT,                    -- ex. « -30 % », « 1 acheté = 1 offert »
    conditions       TEXT,
    lien             TEXT,
    date_fin         TEXT,                    -- facultative, bons plans uniquement (AAAA-MM-JJ)
    -- Moyens de contact autorisés pour cette publication
    contact_telephone TEXT,
    contact_whatsapp  TEXT,
    contact_email     TEXT,
    motif_refus      TEXT,
    vues             INTEGER NOT NULL DEFAULT 0,
    cree_le          TEXT NOT NULL DEFAULT (datetime('now')),
    modifie_le       TEXT NOT NULL DEFAULT (datetime('now')),
    publie_le        TEXT,
    CHECK (type = 'bon_plan' OR date_fin IS NULL)
  );
  CREATE INDEX idx_publications_liste ON publications(type, statut, publie_le DESC);
  CREATE INDEX idx_publications_utilisateur ON publications(utilisateur_id);
  CREATE INDEX idx_publications_categorie ON publications(categorie_id);
  CREATE INDEX idx_publications_ville ON publications(ville_id);

  -- Photos des publications (fichiers optimisés stockés dans DATA_DIR/photos).
  CREATE TABLE photos (
    id             INTEGER PRIMARY KEY,
    publication_id INTEGER NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
    fichier        TEXT NOT NULL,           -- nom de base, sans suffixe de taille
    largeur        INTEGER NOT NULL,
    hauteur        INTEGER NOT NULL,
    ordre          INTEGER NOT NULL DEFAULT 0,
    cree_le        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_photos_publication ON photos(publication_id, ordre);

  -- Favoris des utilisateurs.
  CREATE TABLE favoris (
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    publication_id INTEGER NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
    cree_le        TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (utilisateur_id, publication_id)
  );

  -- Signalements (ouverts aux visiteurs, même non connectés).
  CREATE TABLE signalements (
    id             INTEGER PRIMARY KEY,
    publication_id INTEGER NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
    utilisateur_id INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,
    motif          TEXT NOT NULL CHECK (motif IN ('arnaque', 'contenu_inapproprie', 'doublon', 'offre_expiree', 'mauvaise_categorie', 'autre')),
    commentaire    TEXT,
    statut         TEXT NOT NULL DEFAULT 'ouvert' CHECK (statut IN ('ouvert', 'traite', 'rejete')),
    cree_le        TEXT NOT NULL DEFAULT (datetime('now')),
    traite_le      TEXT
  );
  CREATE INDEX idx_signalements_statut ON signalements(statut);
  `,

  /* ------------------------------------------------------------------ */
  /* 2 — Structure prête pour les évolutions (non utilisée pour l'instant) */
  /*     alertes de recherche, messagerie, options de mise en avant        */
  /* ------------------------------------------------------------------ */
  `
  -- Alertes : un utilisateur enregistre une recherche et reçoit les nouveautés.
  CREATE TABLE alertes (
    id             INTEGER PRIMARY KEY,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    type           TEXT NOT NULL CHECK (type IN ('annonce', 'bon_plan')),
    mots_cles      TEXT,
    categorie_id   INTEGER REFERENCES categories(id) ON DELETE CASCADE,
    ville_id       INTEGER REFERENCES villes(id) ON DELETE CASCADE,
    prix_max       INTEGER,
    frequence      TEXT NOT NULL DEFAULT 'quotidienne' CHECK (frequence IN ('immediate', 'quotidienne', 'hebdomadaire')),
    canal          TEXT NOT NULL DEFAULT 'email' CHECK (canal IN ('email', 'sms', 'whatsapp')),
    active         INTEGER NOT NULL DEFAULT 1,
    dernier_envoi  TEXT,
    cree_le        TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Messagerie : une conversation relie un visiteur intéressé à l'annonceur, à propos d'une publication.
  CREATE TABLE conversations (
    id             INTEGER PRIMARY KEY,
    publication_id INTEGER REFERENCES publications(id) ON DELETE SET NULL,
    cree_le        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE conversation_participants (
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    utilisateur_id  INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    lu_jusqu_au     TEXT,
    PRIMARY KEY (conversation_id, utilisateur_id)
  );
  CREATE TABLE messages (
    id              INTEGER PRIMARY KEY,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    auteur_id       INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,
    contenu         TEXT NOT NULL,
    cree_le         TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_messages_conversation ON messages(conversation_id, cree_le);

  -- Options de mise en avant (catalogue administrable) et souscriptions.
  CREATE TABLE options_mise_en_avant (
    id          INTEGER PRIMARY KEY,
    code        TEXT NOT NULL UNIQUE,
    libelle     TEXT NOT NULL,
    description TEXT,
    duree_jours INTEGER NOT NULL,
    prix        INTEGER NOT NULL,         -- en FCFA
    active      INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE mises_en_avant (
    id             INTEGER PRIMARY KEY,
    publication_id INTEGER NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
    option_id      INTEGER NOT NULL REFERENCES options_mise_en_avant(id),
    debut          TEXT NOT NULL,
    fin            TEXT NOT NULL,
    statut         TEXT NOT NULL DEFAULT 'en_attente_paiement'
                   CHECK (statut IN ('en_attente_paiement', 'active', 'terminee', 'annulee')),
    cree_le        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_mises_en_avant_actives ON mises_en_avant(publication_id, statut, fin);
  `,

  /* ------------------------------------------------------------------ */
  /* 3 — Rubriques et sous-catégories (catégories à deux niveaux)        */
  /* ------------------------------------------------------------------ */
  (base) => {
    base.exec(`
      ALTER TABLE categories ADD COLUMN parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL;
      CREATE INDEX idx_categories_parent ON categories(parent_id, ordre);
    `);
    appliquerArborescence(base);
  },

  /* ------------------------------------------------------------------ */
  /* 4 — Connexion avec Google, Facebook et TikTok                        */
  /* ------------------------------------------------------------------ */
  `
  -- Comptes externes reliés à un utilisateur (un utilisateur peut en avoir plusieurs).
  CREATE TABLE comptes_externes (
    fournisseur    TEXT NOT NULL CHECK (fournisseur IN ('google', 'facebook', 'tiktok')),
    id_externe     TEXT NOT NULL,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    cree_le        TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (fournisseur, id_externe)
  );
  CREATE INDEX idx_comptes_externes_utilisateur ON comptes_externes(utilisateur_id);

  -- Inscription en cours après une première connexion externe : le visiteur doit encore
  -- choisir sa ville et, si le service ne l'a pas fourni (TikTok), un e-mail ou un téléphone.
  CREATE TABLE inscriptions_externes (
    jeton_hash  TEXT PRIMARY KEY,
    fournisseur TEXT NOT NULL,
    id_externe  TEXT NOT NULL,
    nom         TEXT,
    email       TEXT,
    retour      TEXT,
    expire_le   TEXT NOT NULL
  );
  `,

  /* ------------------------------------------------------------------ */
  /* 5 — Vidéo courte (15 à 30 s) jointe à une publication               */
  /* ------------------------------------------------------------------ */
  `
  CREATE TABLE videos (
    id             INTEGER PRIMARY KEY,
    publication_id INTEGER NOT NULL UNIQUE REFERENCES publications(id) ON DELETE CASCADE,
    fichier        TEXT NOT NULL,            -- nom du fichier dans DATA_DIR/videos
    type_mime      TEXT NOT NULL,            -- video/mp4 ou video/quicktime
    duree          REAL NOT NULL,            -- en secondes
    taille         INTEGER NOT NULL,         -- en octets
    cree_le        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `,

  /* ------------------------------------------------------------------ */
  /* 6 — Mot de passe oublié : liens de réinitialisation à usage unique  */
  /* ------------------------------------------------------------------ */
  `
  CREATE TABLE reinitialisations_mdp (
    jeton_hash     TEXT PRIMARY KEY,          -- le jeton envoyé par e-mail est stocké haché
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    expire_le      TEXT NOT NULL,
    cree_le        TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_reinitialisations_utilisateur ON reinitialisations_mdp(utilisateur_id, cree_le);
  `,

  /* ------------------------------------------------------------------ */
  /* 7 — Rubrique « Bébé et puériculture » (après « Mode », ordre 400)    */
  /* ------------------------------------------------------------------ */
  (base) => ajouterRubrique(base, RUBRIQUE_BEBE, 450),

  /* ------------------------------------------------------------------ */
  /* 8 — Prix avant réduction (affiché barré à côté du prix actuel)     */
  /* ------------------------------------------------------------------ */
  `ALTER TABLE publications ADD COLUMN prix_avant INTEGER;`,

  /* ------------------------------------------------------------------ */
  /* 9 — Vues uniques : un visiteur compte une fois par jour et par annonce */
  /* ------------------------------------------------------------------ */
  `
  CREATE TABLE vues (
    publication_id INTEGER NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
    empreinte      TEXT NOT NULL,   -- empreinte anonyme du visiteur, différente chaque jour
    jour           TEXT NOT NULL,   -- AAAA-MM-JJ
    PRIMARY KEY (publication_id, empreinte, jour)
  ) WITHOUT ROWID;
  `,

  /* ------------------------------------------------------------------ */
  /* 10 — Annonces vérifiées par l'équipe (badge vert « Vérifiée »)       */
  /* ------------------------------------------------------------------ */
  `
  ALTER TABLE publications ADD COLUMN verification TEXT NOT NULL DEFAULT 'aucune'
    CHECK (verification IN ('aucune', 'demandee', 'verifiee', 'refusee'));
  ALTER TABLE publications ADD COLUMN verifiee_le TEXT;
  CREATE INDEX idx_publications_verification ON publications(verification);
  `,

  /* ------------------------------------------------------------------ */
  /* 11 — Catégories complémentaires, mots-clés, fusion de doublons       */
  /* ------------------------------------------------------------------ */
  (base) => completerCategories(base),

  /* ------------------------------------------------------------------ */
  /* 12 — Chantier, installation TV, vide-greniers, déménagement          */
  /* ------------------------------------------------------------------ */
  (base) => completerCategories12(base),

  /* ------------------------------------------------------------------ */
  /* 13 — Évaluation des annonceurs (1 à 5 étoiles)                       */
  /* ------------------------------------------------------------------ */
  `
  CREATE TABLE evaluations (
    evaluateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    annonceur_id  INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    note          INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
    cree_le       TEXT NOT NULL DEFAULT (datetime('now')),
    modifie_le    TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (evaluateur_id, annonceur_id),
    CHECK (evaluateur_id <> annonceur_id)
  );
  CREATE INDEX idx_evaluations_annonceur ON evaluations(annonceur_id);
  `,

  /* ------------------------------------------------------------------ */
  /* 14 — Batteries et chargeurs, sécurité auto, beauté et coiffure       */
  /* ------------------------------------------------------------------ */
  (base) => completerCategories14(base),

  /* ------------------------------------------------------------------ */
  /* 15 — Matériel professionnel de boulangerie et restauration           */
  /* ------------------------------------------------------------------ */
  (base) => completerCategories15(base),

  /* ------------------------------------------------------------------ */
  /* 16 — Date limite de candidature des offres d’emploi                  */
  /* ------------------------------------------------------------------ */
  `
  ALTER TABLE publications ADD COLUMN date_limite TEXT;
  CREATE INDEX idx_publications_date_limite ON publications(date_limite) WHERE date_limite IS NOT NULL;
  `,

  /* ------------------------------------------------------------------ */
  /* 17 — Les publications de l'administrateur sont toujours vérifiées    */
  /* ------------------------------------------------------------------ */
  `
  UPDATE publications
     SET verification = 'verifiee', verifiee_le = COALESCE(verifiee_le, datetime('now'))
   WHERE verification <> 'verifiee'
     AND utilisateur_id IN (SELECT id FROM utilisateurs WHERE role = 'admin');
  `,
];
