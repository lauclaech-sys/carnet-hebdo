import type { DatabaseSync } from 'node:sqlite';
import { slugifier } from '../../utils/format';

type Usage = 'tous' | 'annonce' | 'bon_plan';

interface SousCategorie {
  nom: string;
  /** Exemples affichés dans l'administration et sous la catégorie. */
  description?: string;
  slug?: string;
  usage?: Usage;
}

interface Rubrique extends SousCategorie {
  usage: Usage;
  enfants: SousCategorie[];
}

/**
 * Rubriques et sous-catégories de départ (modifiables ensuite dans /admin/categories).
 * Une publication se classe dans une sous-catégorie ; filtrer sur une rubrique
 * affiche toutes ses sous-catégories.
 */
export const ARBORESCENCE: Rubrique[] = [
  {
    nom: 'Immobilier',
    usage: 'annonce',
    description: 'Vente, location, terrains, bureaux',
    enfants: [
      { nom: 'Vente – Appartements', description: 'Appartements à vendre' },
      { nom: 'Vente – Maisons', description: 'Maisons et villas à vendre' },
      { nom: 'Vente – Terrains', description: 'Parcelles et terrains' },
      { nom: 'Immeubles et programmes neufs', description: 'Immeubles, appartements et maisons neufs' },
      { nom: 'Location – Appartements', description: 'Studios, appartements, chambres' },
      { nom: 'Location – Maisons', description: 'Maisons et villas à louer' },
      { nom: 'Location – Bureaux et commerces', description: 'Bureaux, boutiques, entrepôts' },
      { nom: 'Services immobiliers et déménagement', description: 'Agences, déménageurs, gestion locative' },
    ],
  },
  {
    nom: 'Emploi',
    usage: 'annonce',
    description: "Offres et demandes d'emploi",
    enfants: [
      { nom: 'Offres – CDI', description: 'Contrats à durée indéterminée' },
      { nom: 'Offres – CDD', description: 'Contrats à durée déterminée' },
      { nom: 'Offres – Intérim', description: 'Missions temporaires' },
      { nom: 'Offres – Indépendants et missions', description: 'Freelance, prestations ponctuelles' },
      { nom: 'Apprentissage et stages', description: 'Apprentissage, stages, alternance' },
      { nom: 'Bénévolat', description: 'Associations, missions bénévoles' },
      { nom: 'Formation professionnelle', description: 'Formations qualifiantes et certifiantes' },
      { nom: "Demandes d'emploi", description: 'Candidats à la recherche d’un poste' },
    ],
  },
  {
    nom: 'Véhicules',
    usage: 'annonce',
    description: 'Voitures, motos, utilitaires, pièces',
    enfants: [
      { nom: 'Voitures' },
      { nom: 'Motos et scooters' },
      { nom: 'Utilitaires et camions' },
      { nom: 'Pièces et accessoires auto-moto', slug: 'pieces-et-accessoires-auto-moto' },
      { nom: 'Location de véhicules' },
    ],
  },
  {
    nom: 'Mode',
    usage: 'tous',
    description: 'Vêtements, chaussures, montres, bijoux et accessoires',
    enfants: [
      { nom: 'Vêtements – Femmes' },
      { nom: 'Vêtements – Hommes' },
      { nom: 'Vêtements – Enfants' },
      { nom: 'Vêtements – Maternité' },
      { nom: 'Chaussures – Femmes' },
      { nom: 'Chaussures – Hommes' },
      { nom: 'Chaussures – Enfants' },
      { nom: 'Montres et bijoux – Femmes' },
      { nom: 'Montres et bijoux – Hommes' },
      { nom: 'Montres et bijoux – Enfants' },
      { nom: 'Montres et bijoux – Mixtes' },
      { nom: 'Accessoires et gadgets – Femmes' },
      { nom: 'Accessoires et gadgets – Hommes' },
      { nom: 'Accessoires et gadgets – Enfants' },
      { nom: 'Accessoires et gadgets – Mixtes' },
    ],
  },
  {
    nom: 'Maison et jardin',
    usage: 'tous',
    description: 'Électroménager, meubles, décoration, linge, bricolage',
    enfants: [
      { nom: 'Électroménager', description: 'Aspirateur, four, lave-linge, lave-vaisselle, micro-ondes, réfrigérateur…' },
      { nom: 'Art de la table', description: 'Assiettes, services et vaisselle, verres…' },
      { nom: 'Ameublement', description: 'Armoire, buffet, canapé, chaise, table, tabouret et banc, fauteuil, lit, meuble de cuisine, table de salle à manger…' },
      { nom: 'Décoration', description: 'Applique, horloge et pendule, lampadaire, lampe, miroir, rideau, voilage et store, suspension, tableau et toile, tapis, vase et céramique…' },
      { nom: 'Linge de maison', description: 'Équipement du lit, déco textile, linge de bain, linge de lit, linge de table…' },
      { nom: 'Bricolage', description: 'Outillage, quincaillerie, électricité, plomberie, peinture…' },
      { nom: 'Jardin et extérieur', description: 'Mobilier de jardin, plantes, arrosage, barbecue…' },
      { nom: 'Papeterie et fournitures scolaires', description: 'Cahiers, cartables, fournitures de bureau…' },
    ],
  },
  {
    nom: 'Électronique',
    usage: 'tous',
    description: 'Ordinateurs, téléphones, télévisions, consoles',
    enfants: [
      { nom: 'Ordinateurs', description: 'Portables, ordinateurs de bureau' },
      { nom: 'Accessoires informatiques', description: 'Clavier, souris, écran, imprimante, stockage…' },
      { nom: 'Tablettes et liseuses' },
      { nom: 'Photo, audio et vidéo', description: 'Télévision, enceinte, appareil photo, casque, vidéoprojecteur, écouteurs…' },
      { nom: 'Téléphones et objets connectés', description: 'Apple, Samsung, Huawei, Sony, OnePlus, Google, Tecno, Infinix…' },
      { nom: 'Accessoires téléphones et objets connectés', slug: 'accessoires-telephones' },
      { nom: 'Consoles et jeux vidéo', description: 'PlayStation, Xbox, Nintendo, jeux…' },
    ],
  },
  {
    nom: 'Loisirs',
    usage: 'tous',
    description: 'Jeux, jouets, sport, musique, sorties',
    enfants: [
      { nom: 'Jeux vidéo' },
      { nom: 'Jeux de société' },
      { nom: 'Jouets, poupées et accessoires', slug: 'jouets-et-poupees' },
      { nom: 'Sport et plein air' },
      { nom: 'Instruments de musique' },
      { nom: 'Livres, films et musique' },
      { nom: 'Événements et sorties', slug: 'evenements-et-loisirs', description: 'Sorties, activités, spectacles, concerts' },
    ],
  },
  {
    nom: 'Animaux de compagnie',
    usage: 'tous',
    description: 'Chiens, chats, oiseaux, accessoires',
    enfants: [
      { nom: 'Chiens' },
      { nom: 'Chats' },
      { nom: 'Oiseaux' },
      { nom: 'Poissons et aquariums' },
      { nom: 'Autres animaux' },
      { nom: 'Accessoires et alimentation animale' },
      { nom: 'Services pour animaux', description: 'Garde, toilettage, vétérinaire…' },
    ],
  },
  {
    nom: 'Services',
    usage: 'tous',
    description: 'Dépannage, livraison, cours, beauté, événementiel',
    enfants: [
      { nom: 'Dépannage et réparation', description: 'Électricien, plombier, réparation téléphones et électroménager…' },
      { nom: 'Livraison et transport' },
      { nom: 'Ménage et aide à domicile' },
      { nom: 'Cours et soutien scolaire' },
      { nom: 'Beauté et bien-être', description: 'Coiffure, tresses, esthétique, massage…' },
      { nom: 'Événementiel et traiteur', description: 'Mariages, anniversaires, sonorisation, décoration…' },
      { nom: 'Informatique et numérique', description: 'Création de site, maintenance, graphisme…' },
      { nom: 'Autres services' },
    ],
  },
  {
    nom: 'Tourisme',
    usage: 'tous',
    description: 'Hébergements, excursions, voyages',
    enfants: [
      { nom: 'Hébergements', description: 'Hôtels, auberges, appartements meublés' },
      { nom: 'Excursions et visites', description: 'Parcs nationaux, chutes, plages, circuits' },
      { nom: 'Voyages et billets', description: 'Billets d’avion, de bus, de bateau' },
      { nom: 'Location et guides touristiques' },
    ],
  },
  {
    nom: 'Éducation et formation',
    slug: 'education',
    usage: 'tous',
    description: 'Cours, formations, livres et manuels',
    enfants: [
      { nom: 'Cours particuliers' },
      { nom: 'Écoles et formations' },
      { nom: 'Livres et manuels scolaires' },
    ],
  },
  {
    nom: 'Fonds de commerce',
    usage: 'annonce',
    description: 'Commerces à céder ou à reprendre',
    enfants: [
      { nom: 'Restaurants et bars' },
      { nom: 'Dépôts de boissons' },
      { nom: 'Dépôts de gaz' },
      { nom: 'Salons de coiffure et beauté' },
      { nom: 'Boutiques' },
      { nom: 'Autres commerces' },
    ],
  },
  {
    nom: 'Restaurants et sorties',
    usage: 'bon_plan',
    description: 'Menus, happy hours, offres de restaurants et bars',
    enfants: [],
  },
  {
    nom: 'Alimentation et courses',
    usage: 'bon_plan',
    description: 'Promotions des marchés, supérettes et boulangeries',
    enfants: [],
  },
];

/**
 * Anciennes catégories (première version du site) remplacées par la nouvelle
 * arborescence : leurs publications sont reclassées, puis elles sont supprimées.
 */
const CORRESPONDANCES: Record<string, string> = {
  'maison-et-equipement': 'electromenager',
  'telephones-et-informatique': 'telephones-et-objets-connectes',
  'mode-et-beaute': 'beaute-et-bien-etre',
  immobilier: 'location-appartements',
  vehicules: 'motos-et-scooters',
  emploi: 'offres-cdi',
  services: 'autres-services',
  'fonds-de-commerce': 'autres-commerces',
  education: 'cours-particuliers',
};

/**
 * Crée ou met à jour l'arborescence (par slug), reclasse les publications des
 * anciennes catégories et supprime celles qui ne servent plus.
 * Utilisée une seule fois, par la migration 3.
 */
export function appliquerArborescence(base: DatabaseSync): void {
  const trouver = base.prepare('SELECT id FROM categories WHERE slug = ?');
  const inserer = base.prepare(
    'INSERT INTO categories (slug, nom, description, usage, ordre, parent_id, active) VALUES (?, ?, ?, ?, ?, ?, 1)',
  );
  const majour = base.prepare(
    'UPDATE categories SET nom = ?, description = ?, usage = ?, ordre = ?, parent_id = ?, active = 1 WHERE id = ?',
  );
  const enregistrer = (c: SousCategorie, usage: Usage, ordre: number, parentId: number | null): number => {
    const slug = c.slug ?? slugifier(c.nom);
    const existant = trouver.get(slug) as { id: number } | undefined;
    if (existant) {
      majour.run(c.nom, c.description ?? null, usage, ordre, parentId, existant.id);
      return existant.id;
    }
    return Number(inserer.run(slug, c.nom, c.description ?? null, usage, ordre, parentId).lastInsertRowid);
  };

  const slugsUtiles = new Set<string>();
  ARBORESCENCE.forEach((r) => {
    slugsUtiles.add(r.slug ?? slugifier(r.nom));
    r.enfants.forEach((e) => slugsUtiles.add(e.slug ?? slugifier(e.nom)));
  });

  // 1. Les rubriques d'abord (sans parent), puis leurs sous-catégories.
  ARBORESCENCE.forEach((rubrique, i) => {
    const id = enregistrer(rubrique, rubrique.usage, (i + 1) * 100, null);
    rubrique.enfants.forEach((enfant, j) => enregistrer(enfant, enfant.usage ?? rubrique.usage, (i + 1) * 100 + j + 1, id));
  });

  // 2. Reclassement : aucune publication ne doit rester sur une rubrique qui a des sous-catégories,
  //    ni sur une ancienne catégorie disparue.
  const reclasser = base.prepare(
    'UPDATE publications SET categorie_id = (SELECT id FROM categories WHERE slug = ?) WHERE categorie_id = (SELECT id FROM categories WHERE slug = ?)',
  );
  for (const [ancien, nouveau] of Object.entries(CORRESPONDANCES)) reclasser.run(nouveau, ancien);

  // 3. Suppression des anciennes catégories devenues inutiles et vides.
  const anciennes = base.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>;
  const compter = base.prepare('SELECT COUNT(*) AS n FROM publications WHERE categorie_id = ?');
  const supprimer = base.prepare('DELETE FROM categories WHERE id = ?');
  for (const c of anciennes) {
    if (slugsUtiles.has(c.slug)) continue;
    if ((compter.get(c.id) as { n: number }).n === 0) supprimer.run(c.id);
  }
}

/* -------------------------------------------------------------------------- */
/* Rubriques ajoutées après la mise en ligne (une migration par ajout)         */
/* -------------------------------------------------------------------------- */

/** Migration 7 : rubrique « Bébé et puériculture », placée juste après « Mode ». */
export const RUBRIQUE_BEBE: Rubrique = {
  nom: 'Bébé et puériculture',
  usage: 'tous',
  description: 'Vêtements, chaussures, poussettes, sacs et accessoires pour bébé',
  enfants: [
    { nom: 'Vêtements bébé', description: 'Bodies, pyjamas, ensembles, de la naissance à 3 ans' },
    { nom: 'Chaussures bébé', description: 'Chaussons, premiers pas, sandales' },
    { nom: 'Sacs à langer et sacs bébé', description: 'Sacs à langer, sacs à dos, trousses de toilette' },
    { nom: 'Poussettes et landaus', description: 'Poussettes, landaus, trolleys, porte-bébés' },
    { nom: 'Sièges auto et transport', description: 'Sièges auto, rehausseurs, porte-bébés' },
    { nom: 'Lits, berceaux et chambre bébé', description: 'Lits, berceaux, parcs, matelas, mobilier' },
    { nom: 'Repas et biberons', description: 'Biberons, chaises hautes, vaisselle, stérilisateurs' },
    { nom: 'Bain, soins et hygiène', description: 'Baignoires, couches, matelas à langer, soins' },
    { nom: 'Jouets et éveil bébé', description: 'Hochets, tapis d’éveil, peluches, jouets premier âge' },
    { nom: 'Accessoires bébé', description: 'Tétines, bavoirs, babyphones, barrières de sécurité…' },
  ],
};

/**
 * Ajoute une rubrique et ses sous-catégories si elles n'existent pas encore (par slug),
 * sans modifier ce que l'administrateur a pu changer depuis.
 */
export function ajouterRubrique(base: DatabaseSync, rubrique: Rubrique, ordre: number): void {
  const trouver = base.prepare('SELECT id FROM categories WHERE slug = ?');
  const inserer = base.prepare(
    'INSERT INTO categories (slug, nom, description, usage, ordre, parent_id, active) VALUES (?, ?, ?, ?, ?, ?, 1)',
  );
  const slugRubrique = rubrique.slug ?? slugifier(rubrique.nom);
  const existante = trouver.get(slugRubrique) as { id: number } | undefined;
  const parentId = existante
    ? existante.id
    : Number(inserer.run(slugRubrique, rubrique.nom, rubrique.description ?? null, rubrique.usage, ordre, null).lastInsertRowid);
  rubrique.enfants.forEach((e, i) => {
    const slug = e.slug ?? slugifier(e.nom);
    if (!trouver.get(slug)) inserer.run(slug, e.nom, e.description ?? null, e.usage ?? rubrique.usage, ordre + i + 1, parentId);
  });
}

/* -------------------------------------------------------------------------- */
/* Migration 11 : catégories complémentaires, mots-clés et fusion de doublons   */
/* -------------------------------------------------------------------------- */

/** Sous-catégories ajoutées, par slug de rubrique parente. */
const AJOUTS: Record<string, SousCategorie[]> = {
  immobilier: [
    { nom: 'Location – Studios et chambres meublés', description: 'Studios meublés, chambres meublées' },
    { nom: 'Location courte durée et chambres de passe', description: 'Chambres de passe, location à la nuitée ou à la semaine' },
  ],
  vehicules: [
    { nom: 'Motos électriques', description: 'Motos et scooters électriques' },
    { nom: 'Vélos et VTT', description: 'Vélos tout-terrain, vélos de ville, vélos pour enfants' },
    { nom: 'Moteurs et pièces mécaniques', description: 'Moteurs de voiture, boîtes de vitesses, pièces mécaniques' },
    { nom: 'Carrosserie', description: 'Coques de voiture, portières, pare-chocs, rétroviseurs' },
    { nom: 'Jantes et pneus', description: 'Jantes en aluminium, jantes tôle, pneus' },
    { nom: 'Autoradios et caméras de recul', description: 'Autoradios, caméras de recul, électronique embarquée' },
  ],
  'maison-et-jardin': [
    { nom: 'Matelas et literie', description: 'Matelas, sommiers, oreillers' },
    { nom: 'Climatisation et ventilation', description: 'Climatiseurs neufs ou d’occasion, ventilateurs' },
    { nom: 'Surpresseurs et pompes à eau', description: 'Surpresseurs à eau, pompes, citernes, réservoirs' },
  ],
  electronique: [
    { nom: 'Télévisions', description: 'Téléviseurs, écrans plats, décodeurs' },
    { nom: 'Caméras de surveillance et alarmes', description: 'Caméras de maison, alarmes, vidéosurveillance, interphones' },
  ],
  services: [
    { nom: 'Électricité et électromécanique', description: 'Électricien, électromécanicien, installation et dépannage' },
    { nom: 'Plomberie', description: 'Plombier : installation, fuites, sanitaires' },
    { nom: 'Mécanique auto et moto', description: 'Mécanicien, entretien et réparation de véhicules' },
    { nom: 'Chefs cuisiniers', description: 'Chef cuisinier, cuisine à domicile, repas pour événements' },
    { nom: 'Coiffure à domicile', description: 'Coiffeuse et coiffeur à domicile, tresses' },
    { nom: 'Massage à domicile', description: 'Masseuse, masseur à domicile' },
    { nom: 'Manucure et pédicure', description: 'Manucure, pédicure, pose d’ongles' },
    { nom: 'Salles et espaces de mariage', description: 'Location de salles et d’espaces pour mariages et fêtes' },
  ],
};

/** Nouvelle rubrique « Matériaux et récupération », placée après « Fonds de commerce ». */
const RUBRIQUE_MATERIAUX: Rubrique = {
  nom: 'Matériaux et récupération',
  usage: 'annonce',
  description: 'Matériaux de construction, ferraille, métaux, casiers et bouteilles',
  enfants: [
    { nom: 'Matériaux de construction', description: 'Sacs de ciment, fer à béton, tôles, briques, sable, gravier' },
    { nom: 'Ferraille, cuivre et métaux', description: 'Ferraille, cuivre, aluminium, métaux de récupération' },
    { nom: 'Casiers et bouteilles', description: 'Casiers de bouteilles, bouteilles vides, emballages consignés' },
  ],
};

/** Mots-clés (descriptions) des catégories existantes, utilisés aussi par la recherche. */
const MOTS_CLES: Record<string, string> = {
  ameublement: 'Canapés, chaises (y compris en plastique), tables, armoires, buffets, lits, tabourets, bancs, fauteuils, meubles de cuisine…',
  'jardin-et-exterieur': 'Mobilier de jardin, plantes, pots de fleurs, pots en bois, arrosage, barbecue…',
  'papeterie-et-fournitures-scolaires': 'Cahiers, sacs d’école, cartables, fournitures de bureau…',
  'photo-audio-et-video': 'Enceintes, appareils photo, casques, vidéoprojecteurs, écouteurs…',
  'tablettes-et-liseuses': 'Tablettes électroniques, liseuses',
  'pieces-et-accessoires-auto-moto': 'Autres pièces et accessoires auto et moto',
  hebergements: 'Hôtels, auberges, appartements meublés',
  'restaurants-et-bars': 'Restaurants, pizzerias, bars, maquis',
  'restaurants-et-sorties': 'Restaurants, pizzerias, menus, happy hours…',
  'beaute-et-bien-etre': 'Esthétique, soins du visage et du corps, salons de beauté…',
  'depannage-et-reparation': 'Réparation de téléphones et d’électroménager, dépannage divers…',
  'consoles-et-jeux-video': 'PlayStation, Xbox, Nintendo, jeux vidéo…',
  'cours-et-soutien-scolaire': 'Cours particuliers, soutien scolaire, répétiteurs à domicile',
  'menage-et-aide-a-domicile': 'Services à domicile : ménage, repassage, garde, aide aux personnes',
};

/** Doublons fusionnés : les publications passent dans la catégorie gardée. */
const FUSIONS: Record<string, string> = {
  'cours-particuliers': 'cours-et-soutien-scolaire',
  'jeux-video': 'consoles-et-jeux-video',
};

export function completerCategories(base: DatabaseSync): void {
  const trouver = base.prepare('SELECT id, ordre, usage FROM categories WHERE slug = ?');
  const maxOrdre = base.prepare('SELECT MAX(ordre) AS m FROM categories WHERE parent_id = ?');
  const inserer = base.prepare(
    'INSERT INTO categories (slug, nom, description, usage, ordre, parent_id, active) VALUES (?, ?, ?, ?, ?, ?, 1)',
  );

  // 1. Nouvelles sous-catégories, à la suite de celles de chaque rubrique.
  for (const [slugParent, enfants] of Object.entries(AJOUTS)) {
    const parent = trouver.get(slugParent) as { id: number; ordre: number; usage: Usage } | undefined;
    if (!parent) continue;
    let ordre = ((maxOrdre.get(parent.id) as { m: number | null }).m ?? parent.ordre) + 1;
    for (const e of enfants) {
      const slug = e.slug ?? slugifier(e.nom);
      if (trouver.get(slug)) continue;
      inserer.run(slug, e.nom, e.description ?? null, e.usage ?? parent.usage, ordre++, parent.id);
    }
  }

  // 2. Nouvelle rubrique.
  ajouterRubrique(base, RUBRIQUE_MATERIAUX, 1250);

  // 3. Mots-clés des catégories existantes.
  const majDescription = base.prepare('UPDATE categories SET description = ? WHERE slug = ?');
  for (const [slug, description] of Object.entries(MOTS_CLES)) majDescription.run(description, slug);

  // 4. Fusion des doublons.
  const deplacer = base.prepare(
    'UPDATE publications SET categorie_id = (SELECT id FROM categories WHERE slug = ?) WHERE categorie_id = (SELECT id FROM categories WHERE slug = ?)',
  );
  const supprimer = base.prepare('DELETE FROM categories WHERE slug = ?');
  for (const [ancien, garde] of Object.entries(FUSIONS)) {
    if (!trouver.get(garde)) continue;
    deplacer.run(garde, ancien);
    supprimer.run(ancien);
  }
}

/* -------------------------------------------------------------------------- */
/* Migration 12 : chantier, installation TV, vide-greniers, déménagement        */
/* -------------------------------------------------------------------------- */

const AJOUTS_12: Record<string, SousCategorie[]> = {
  'materiaux-et-recuperation': [
    { nom: 'Sable, gravier et concassé', description: 'Sable, gravier, concassé, pierres, moellons, latérite' },
    { nom: 'Équipements de sécurité et tenues de travail', description: 'Casques de sécurité, combinaisons, gilets, gants, chaussures de sécurité' },
  ],
  'maison-et-jardin': [
    { nom: 'Vide-greniers et lots divers', usage: 'tous', description: 'Vide-greniers, brocantes, lots d’objets, déstockage de particuliers' },
  ],
  services: [
    { nom: 'Peinture, carrelage et maçonnerie', description: 'Peintre, carreleur, maçon, travaux de finition' },
    { nom: 'Installation TV, Canal+ et IPTV', description: 'Installation Canal+, IPTV, paraboles, antennes, pose de supports de télévision' },
  ],
};

/** Noms corrigés (le slug ne change pas, les liens restent valables). */
const RENOMMAGES_12: Record<string, { nom: string; description: string }> = {
  'materiaux-et-recuperation': {
    nom: 'Matériaux, chantier et récupération',
    description: 'Matériaux de construction, sable, équipements de chantier, ferraille, casiers et bouteilles',
  },
  // Le déménagement est regroupé dans les services (plus de doublon avec l'immobilier).
  'services-immobiliers-et-demenagement': {
    nom: 'Services immobiliers',
    description: 'Agences immobilières, gestion locative, estimation',
  },
  'livraison-et-transport': {
    nom: 'Livraison, transport et déménagement',
    description: 'Livraison, coursiers, transport de marchandises, déménagement, déménageurs',
  },
};

const MOTS_CLES_12: Record<string, string> = {
  electromenager: 'Machine à laver (lave-linge), réfrigérateur, congélateur, four, cuisinière, micro-ondes, aspirateur, lave-vaisselle…',
  decoration: 'Rideaux, voilages et stores, tapis, miroirs, lampes, lampadaires, appliques, horloges, tableaux, vases…',
  ameublement: 'Canapés (cuir, tissu), chaises (y compris en plastique), tables, armoires, buffets, lits, tabourets, bancs, fauteuils, meubles de cuisine…',
  'materiaux-de-construction': 'Sacs de ciment, fer à béton, tôles, briques, parpaings, bois de coffrage',
  plomberie: 'Plombier : installation, fuites, sanitaires, chauffe-eau',
};

export function completerCategories12(base: DatabaseSync): void {
  const trouver = base.prepare('SELECT id, ordre, usage FROM categories WHERE slug = ?');
  const maxOrdre = base.prepare('SELECT MAX(ordre) AS m FROM categories WHERE parent_id = ?');
  const inserer = base.prepare(
    'INSERT INTO categories (slug, nom, description, usage, ordre, parent_id, active) VALUES (?, ?, ?, ?, ?, ?, 1)',
  );
  for (const [slugParent, enfants] of Object.entries(AJOUTS_12)) {
    const parent = trouver.get(slugParent) as { id: number; ordre: number; usage: Usage } | undefined;
    if (!parent) continue;
    let ordre = ((maxOrdre.get(parent.id) as { m: number | null }).m ?? parent.ordre) + 1;
    for (const e of enfants) {
      const slug = e.slug ?? slugifier(e.nom);
      if (trouver.get(slug)) continue;
      inserer.run(slug, e.nom, e.description ?? null, e.usage ?? parent.usage, ordre++, parent.id);
    }
  }
  const renommer = base.prepare('UPDATE categories SET nom = ?, description = ? WHERE slug = ?');
  for (const [slug, r] of Object.entries(RENOMMAGES_12)) renommer.run(r.nom, r.description, slug);
  const majDescription = base.prepare('UPDATE categories SET description = ? WHERE slug = ?');
  for (const [slug, d] of Object.entries(MOTS_CLES_12)) majDescription.run(d, slug);
}

/* -------------------------------------------------------------------------- */
/* Migration 14 : batteries et chargeurs, sécurité auto, beauté et coiffure     */
/* -------------------------------------------------------------------------- */

const AJOUTS_14: Record<string, SousCategorie[]> = {
  vehicules: [
    {
      nom: 'Batteries et chargeurs',
      description: 'Batteries auto et moto, chargeurs de batterie, chargeur à impulsion universel, booster, câbles de démarrage',
    },
    {
      nom: 'Équipements de sécurité et outillage auto',
      description: 'Triangle de signalisation, gilet de sécurité, clé de roue (clé en croix), cric, extincteur, trousse de secours',
    },
  ],
  mode: [
    {
      nom: 'Beauté, coiffure et soins',
      usage: 'tous',
      description: 'Brosse rotative, brosse soufflante, sèche-cheveux, lisseur, fer à boucler, tondeuse, produits de beauté et parfums',
    },
  ],
};

export function completerCategories14(base: DatabaseSync): void {
  const trouver = base.prepare('SELECT id, ordre, usage FROM categories WHERE slug = ?');
  const maxOrdre = base.prepare('SELECT MAX(ordre) AS m FROM categories WHERE parent_id = ?');
  const inserer = base.prepare(
    'INSERT INTO categories (slug, nom, description, usage, ordre, parent_id, active) VALUES (?, ?, ?, ?, ?, ?, 1)',
  );
  for (const [slugParent, enfants] of Object.entries(AJOUTS_14)) {
    const parent = trouver.get(slugParent) as { id: number; ordre: number; usage: Usage } | undefined;
    if (!parent) continue;
    let ordre = ((maxOrdre.get(parent.id) as { m: number | null }).m ?? parent.ordre) + 1;
    for (const e of enfants) {
      const slug = e.slug ?? slugifier(e.nom);
      if (trouver.get(slug)) continue;
      inserer.run(slug, e.nom, e.description ?? null, e.usage ?? parent.usage, ordre++, parent.id);
    }
  }
  // Les pièces auto renvoient désormais vers ces nouvelles sous-catégories pour la sécurité et les batteries.
  base
    .prepare('UPDATE categories SET description = ? WHERE slug = ?')
    .run('Autres pièces et accessoires auto et moto : rétroviseurs, phares, filtres, housses, tapis', 'pieces-et-accessoires-auto-moto');
}

/* -------------------------------------------------------------------------- */
/* Migration 15 : matériel professionnel de boulangerie et de restauration      */
/* -------------------------------------------------------------------------- */

const AJOUTS_15: Record<string, SousCategorie[]> = {
  'fonds-de-commerce': [
    {
      nom: 'Matériel professionnel de boulangerie et restauration',
      description:
        'Pétrin, pétrin industriel professionnel, mélangeur à pâte, batteur, four de boulangerie, laminoir, façonneuse, friteuse, chambre froide',
    },
  ],
};

export function completerCategories15(base: DatabaseSync): void {
  const trouver = base.prepare('SELECT id, ordre, usage FROM categories WHERE slug = ?');
  const maxOrdre = base.prepare('SELECT MAX(ordre) AS m FROM categories WHERE parent_id = ?');
  const inserer = base.prepare(
    'INSERT INTO categories (slug, nom, description, usage, ordre, parent_id, active) VALUES (?, ?, ?, ?, ?, ?, 1)',
  );
  for (const [slugParent, enfants] of Object.entries(AJOUTS_15)) {
    const parent = trouver.get(slugParent) as { id: number; ordre: number; usage: Usage } | undefined;
    if (!parent) continue;
    let ordre = ((maxOrdre.get(parent.id) as { m: number | null }).m ?? parent.ordre) + 1;
    for (const e of enfants) {
      const slug = e.slug ?? slugifier(e.nom);
      if (trouver.get(slug)) continue;
      inserer.run(slug, e.nom, e.description ?? null, e.usage ?? parent.usage, ordre++, parent.id);
    }
  }
}
