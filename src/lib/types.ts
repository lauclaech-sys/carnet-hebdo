export type TypePublication = 'annonce' | 'bon_plan';
export type StatutPublication = 'brouillon' | 'en_attente' | 'publiee' | 'refusee' | 'cloturee';
export type Role = 'membre' | 'admin';
export type Verification = 'aucune' | 'demandee' | 'verifiee' | 'refusee';

export interface Ville {
  id: number;
  slug: string;
  nom: string;
  departement: string | null;
  latitude: number | null;
  longitude: number | null;
  principale: number;
  ordre: number;
  active: number;
}

export interface Categorie {
  id: number;
  slug: string;
  nom: string;
  description: string | null;
  usage: 'tous' | TypePublication;
  ordre: number;
  active: number;
  /** Rubrique parente (null pour une rubrique). */
  parent_id: number | null;
}

/** Rubrique et ses sous-catégories. */
export interface Rubrique extends Categorie {
  enfants: Categorie[];
}

export interface Utilisateur {
  id: number;
  nom_affiche: string;
  email: string | null;
  telephone: string | null;
  ville_id: number | null;
  role: Role;
  type_compte: 'particulier' | 'professionnel';
  contact_telephone: number;
  contact_whatsapp: number;
  contact_email: number;
  whatsapp: string | null;
  suspendu: number;
  cree_le: string;
}

export interface Photo {
  id: number;
  publication_id: number;
  fichier: string;
  largeur: number;
  hauteur: number;
  ordre: number;
}

/** Publication enrichie des libellés utiles à l'affichage. */
export interface Publication {
  id: number;
  slug: string;
  type: TypePublication;
  statut: StatutPublication;
  nature: 'offre' | 'demande';
  utilisateur_id: number;
  categorie_id: number;
  ville_id: number;
  quartier: string | null;
  titre: string;
  description: string;
  prix: number | null;
  /** Prix avant réduction (FCFA), affiché barré ; null s'il n'y a pas de réduction. */
  prix_avant: number | null;
  /** Vérification par l'équipe : aucune, demandée, vérifiée (badge vert) ou refusée. */
  verification: Verification;
  verifiee_le: string | null;
  prix_a_debattre: number;
  enseigne: string | null;
  avantage: string | null;
  conditions: string | null;
  lien: string | null;
  date_fin: string | null;
  /** Date limite de candidature (offres d’emploi), AAAA-MM-JJ. */
  date_limite: string | null;
  contact_telephone: string | null;
  contact_whatsapp: string | null;
  contact_email: string | null;
  motif_refus: string | null;
  vues: number;
  cree_le: string;
  modifie_le: string;
  publie_le: string | null;
  // Jointures
  categorie_nom: string;
  categorie_slug: string;
  /** Rubrique de la catégorie (null si la catégorie est elle-même une rubrique). */
  rubrique_nom: string | null;
  rubrique_slug: string | null;
  ville_nom: string;
  ville_slug: string;
  auteur_nom: string;
  auteur_type: 'particulier' | 'professionnel';
  auteur_depuis: string;
  /** Note moyenne de l'annonceur (1 à 5, au dixième) ; null s'il n'a pas encore été évalué. */
  note_moyenne: number | null;
  /** Nombre d'évaluations reçues par l'annonceur. */
  note_nombre: number;
  photo_fichier: string | null;
  sponsorise: number;
  /** La publication a une vidéo (0 ou 1). */
  a_video: number;
}

export const LIBELLES_STATUT: Record<StatutPublication, string> = {
  brouillon: 'Brouillon',
  en_attente: 'En attente',
  publiee: 'Publiée',
  refusee: 'Refusée',
  cloturee: 'Clôturée',
};

export const LIBELLES_TYPE: Record<TypePublication, string> = {
  annonce: 'Annonce',
  bon_plan: 'Bon plan',
};

export const MOTIFS_SIGNALEMENT = {
  arnaque: 'Arnaque ou fraude',
  contenu_inapproprie: 'Contenu inapproprié',
  doublon: 'Annonce en double',
  offre_expiree: 'Offre expirée',
  mauvaise_categorie: 'Mauvaise catégorie',
  autre: 'Autre motif',
} as const;
export type MotifSignalement = keyof typeof MOTIFS_SIGNALEMENT;

/** Chemin de la page publique d'une publication. */
export function urlPublication(p: Pick<Publication, 'type' | 'slug'>): string {
  return p.type === 'bon_plan' ? `/bons-plans/${p.slug}` : `/annonces/${p.slug}`;
}
