import type { DatabaseSync } from 'node:sqlite';
import { ADMIN_EMAIL, ADMIN_PASSWORD, CARNET_DEMO, DEMO_PASSWORD } from 'astro:env/server';
import { hacherMotDePasse } from '../motDePasse';
import { slugifier } from '../../utils/format';

/* -------------------------------------------------------------------------- */
/* Données de référence (modifiables ensuite depuis l'administration)          */
/* -------------------------------------------------------------------------- */

const VILLES: Array<[nom: string, departement: string, lat: number, lon: number, principale: boolean]> = [
  ['Brazzaville', 'Brazzaville', -4.2634, 15.2429, true],
  ['Pointe-Noire', 'Pointe-Noire', -4.7761, 11.8635, true],
  ['Dolisie', 'Niari', -4.1989, 12.6666, true],
  ['Nkayi', 'Bouenza', -4.1833, 13.2833, true],
  ['Ouesso', 'Sangha', 1.6136, 16.0517, true],
  ['Oyo', 'Cuvette', -1.1631, 15.9719, true],
  ['Owando', 'Cuvette', -0.4819, 15.8999, true],
  ['Impfondo', 'Likouala', 1.6381, 18.0667, true],
  ['Madingou', 'Bouenza', -4.1536, 13.55, false],
  ['Sibiti', 'Lékoumou', -3.6819, 13.35, false],
  ['Kinkala', 'Pool', -4.3614, 14.7644, false],
  ['Djambala', 'Plateaux', -2.5447, 14.7533, false],
  ['Gamboma', 'Plateaux', -1.8764, 15.8644, false],
  ['Ewo', 'Cuvette-Ouest', -0.8725, 14.8206, false],
];

// Les catégories (rubriques et sous-catégories) sont créées par la migration 3 :
// voir src/lib/db/arborescence.ts.

const OPTIONS_MISE_EN_AVANT: Array<[code: string, libelle: string, description: string, jours: number, prix: number]> = [
  ['remontee', 'Remontée en tête', 'La publication repasse en tête des résultats.', 1, 0],
  ['sponsorise_7j', 'Sponsorisé 7 jours', 'Mention « Sponsorisé » et position prioritaire pendant 7 jours.', 7, 0],
];

/**
 * Insère les données de référence si la base est vide, crée le compte administrateur
 * et, en développement, des contenus fictifs de démonstration.
 */
export async function initialiserDonnees(base: DatabaseSync): Promise<void> {
  const compte = (table: string) =>
    (base.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

  if (compte('villes') === 0) {
    const ins = base.prepare(
      'INSERT INTO villes (slug, nom, departement, latitude, longitude, principale, ordre) VALUES (?, ?, ?, ?, ?, ?, ?)',
    );
    VILLES.forEach(([nom, dep, lat, lon, principale], i) =>
      ins.run(slugifier(nom), nom, dep, lat, lon, principale ? 1 : 0, i + 1),
    );
  }

  if (compte('options_mise_en_avant') === 0) {
    const ins = base.prepare(
      'INSERT INTO options_mise_en_avant (code, libelle, description, duree_jours, prix) VALUES (?, ?, ?, ?, ?)',
    );
    OPTIONS_MISE_EN_AVANT.forEach(([code, libelle, description, jours, prix]) =>
      ins.run(code, libelle, description, jours, prix),
    );
  }

  // Compte administrateur initial
  const admins = (base.prepare("SELECT COUNT(*) AS n FROM utilisateurs WHERE role = 'admin'").get() as { n: number }).n;
  if (admins === 0 && ADMIN_EMAIL && ADMIN_PASSWORD) {
    base
      .prepare(
        "INSERT INTO utilisateurs (nom_affiche, email, mot_de_passe_hash, role, ville_id) VALUES (?, ?, ?, 'admin', 1)",
      )
      .run('Équipe Carnet Hebdo', ADMIN_EMAIL, await hacherMotDePasse(ADMIN_PASSWORD));
  }

  const demo = import.meta.env.DEV ? CARNET_DEMO !== '0' : CARNET_DEMO === '1';
  if (demo && compte('publications') === 0) await insererDemo(base);
}

/* -------------------------------------------------------------------------- */
/* Contenus FICTIFS de démonstration                                           */
/* -------------------------------------------------------------------------- */

type Demo = {
  type: 'annonce' | 'bon_plan';
  auteur: number;
  categorie: string;
  ville: string;
  quartier?: string;
  titre: string;
  description: string;
  prix?: number;
  debattre?: boolean;
  nature?: 'offre' | 'demande';
  enseigne?: string;
  avantage?: string;
  conditions?: string;
  finDansJours?: number;
  ilYaJours: number;
};

async function insererDemo(base: DatabaseSync): Promise<void> {
  const mdp = await hacherMotDePasse(DEMO_PASSWORD ?? crypto.randomUUID());
  const insUtil = base.prepare(
    `INSERT INTO utilisateurs (nom_affiche, email, telephone, mot_de_passe_hash, ville_id, type_compte, whatsapp)
     VALUES (?, ?, ?, ?, (SELECT id FROM villes WHERE slug = ?), ?, ?)`,
  );
  const auteurs = [
    insUtil.run('Awa (démo)', 'awa.demo@carnethebdo.test', '060000001', mdp, 'brazzaville', 'particulier', '060000001'),
    insUtil.run('Boutique Exemple (démo)', 'boutique.demo@carnethebdo.test', '060000002', mdp, 'pointe-noire', 'professionnel', '060000002'),
    insUtil.run('Junior (démo)', 'junior.demo@carnethebdo.test', '050000003', mdp, 'dolisie', 'particulier', null),
  ].map((r) => Number(r.lastInsertRowid));

  const contenus: Demo[] = [
    { type: 'annonce', auteur: 0, categorie: 'location-appartements', ville: 'brazzaville', quartier: 'Moungali', titre: 'Studio meublé à louer près du marché Total', description: 'Studio meublé avec douche interne, eau et électricité. Quartier calme, proche des transports.\n\nAnnonce fictive de démonstration.', prix: 85000, debattre: true, ilYaJours: 0 },
    { type: 'annonce', auteur: 2, categorie: 'motos-et-scooters', ville: 'dolisie', titre: 'Moto Yamaha 125 en bon état', description: 'Moto entretenue régulièrement, papiers à jour. Visible à Dolisie centre.\n\nAnnonce fictive de démonstration.', prix: 650000, debattre: true, ilYaJours: 1 },
    { type: 'annonce', auteur: 1, categorie: 'ordinateurs', ville: 'pointe-noire', quartier: 'Centre-ville', titre: 'Ordinateur portable 15 pouces reconditionné', description: 'Processeur récent, 8 Go de mémoire, SSD 256 Go. Garantie boutique 3 mois.\n\nAnnonce fictive de démonstration.', prix: 210000, ilYaJours: 1 },
    { type: 'annonce', auteur: 0, categorie: 'offres-cdi', ville: 'brazzaville', quartier: 'Bacongo', titre: 'Recherche vendeuse pour boutique de pagnes', description: 'Poste à temps plein, du lundi au samedi. Expérience en vente appréciée.\n\nAnnonce fictive de démonstration.', ilYaJours: 2 },
    { type: 'annonce', auteur: 2, categorie: 'demandes-d-emploi', ville: 'dolisie', titre: 'Chauffeur permis B cherche emploi', description: 'Cinq ans d’expérience, disponible immédiatement, connaît bien la région du Niari.\n\nAnnonce fictive de démonstration.', nature: 'demande', ilYaJours: 3 },
    { type: 'annonce', auteur: 1, categorie: 'electromenager', ville: 'pointe-noire', titre: 'Réfrigérateur 200 L', description: 'Réfrigérateur fonctionnel, consommation réduite. Livraison possible sur Pointe-Noire.\n\nAnnonce fictive de démonstration.', prix: 120000, ilYaJours: 4 },
    { type: 'annonce', auteur: 0, categorie: 'cours-et-soutien-scolaire', ville: 'brazzaville', titre: 'Cours de soutien en mathématiques à domicile', description: 'Collège et lycée, préparation au BEPC et au BAC.\n\nAnnonce fictive de démonstration.', prix: 5000, ilYaJours: 5 },
    { type: 'annonce', auteur: 2, categorie: 'depots-de-boissons', ville: 'nkayi', titre: 'Dépôt de boissons à céder', description: 'Emplacement passant, clientèle fidèle, stock inclus.\n\nAnnonce fictive de démonstration.', prix: 1500000, debattre: true, ilYaJours: 9 },
    { type: 'bon_plan', auteur: 1, categorie: 'restaurants-et-sorties', ville: 'pointe-noire', titre: 'Menu du midi à prix réduit', enseigne: 'Restaurant Exemple', avantage: '-20 %', prix: 4000, conditions: 'Du lundi au vendredi, de 12 h à 15 h.', description: 'Plat du jour, boisson et dessert.\n\nBon plan fictif de démonstration.', finDansJours: 14, ilYaJours: 0 },
    { type: 'bon_plan', auteur: 1, categorie: 'accessoires-telephones', ville: 'pointe-noire', titre: 'Coque et verre trempé offerts', enseigne: 'Boutique Exemple', avantage: 'Accessoires offerts', conditions: 'Pour tout achat d’un smartphone.', description: 'Offre valable dans la limite des stocks.\n\nBon plan fictif de démonstration.', finDansJours: 7, ilYaJours: 1 },
    { type: 'bon_plan', auteur: 0, categorie: 'alimentation-et-courses', ville: 'brazzaville', titre: 'Pain du soir à moitié prix', enseigne: 'Boulangerie Exemple', avantage: '-50 %', conditions: 'Tous les jours après 19 h.', description: 'Baguettes et pains ronds de la journée.\n\nBon plan fictif de démonstration.', ilYaJours: 2 },
    { type: 'bon_plan', auteur: 0, categorie: 'evenements-et-loisirs', ville: 'brazzaville', titre: 'Entrée gratuite au concert de quartier', enseigne: 'Association Exemple', avantage: 'Gratuit', prix: 0, conditions: 'Sur présentation de cette annonce.', description: 'Soirée musicale en plein air.\n\nBon plan fictif de démonstration.', finDansJours: -2, ilYaJours: 12 },
    { type: 'bon_plan', auteur: 2, categorie: 'beaute-et-bien-etre', ville: 'dolisie', titre: 'Tresses enfants à tarif réduit', enseigne: 'Salon Exemple', avantage: '-30 %', prix: 3500, conditions: 'Le mercredi uniquement.', description: 'Sur rendez-vous.\n\nBon plan fictif de démonstration.', finDansJours: 21, ilYaJours: 3 },
  ];

  const ins = base.prepare(
    `INSERT INTO publications
      (slug, type, statut, nature, utilisateur_id, categorie_id, ville_id, quartier, titre, description, prix,
       prix_a_debattre, enseigne, avantage, conditions, date_fin, contact_telephone, contact_whatsapp,
       cree_le, modifie_le, publie_le)
     VALUES (?, ?, 'publiee', ?, ?, (SELECT id FROM categories WHERE slug = ?), (SELECT id FROM villes WHERE slug = ?),
       ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?), datetime('now', ?))`,
  );
  const majSlug = base.prepare('UPDATE publications SET slug = ? WHERE id = ?');
  const telephones = ['060000001', '060000002', '050000003'];

  for (const c of contenus) {
    const decalage = `-${c.ilYaJours} days`;
    const dateFin =
      c.finDansJours === undefined
        ? null
        : new Date(Date.now() + c.finDansJours * 86_400_000).toISOString().slice(0, 10);
    const r = ins.run(
      `tmp-${crypto.randomUUID()}`,
      c.type,
      c.nature ?? 'offre',
      auteurs[c.auteur]!,
      c.categorie,
      c.ville,
      c.quartier ?? null,
      c.titre,
      c.description,
      c.prix ?? null,
      c.debattre ? 1 : 0,
      c.enseigne ?? null,
      c.avantage ?? null,
      c.conditions ?? null,
      dateFin,
      telephones[c.auteur]!,
      c.auteur === 2 ? null : telephones[c.auteur]!,
      decalage,
      decalage,
      decalage,
    );
    const id = Number(r.lastInsertRowid);
    majSlug.run(`${slugifier(c.titre)}-${id}`, id);
  }
}
