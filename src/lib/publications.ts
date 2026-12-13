import { db, transaction } from './db';
import type { Photo, Publication, StatutPublication, TypePublication } from './types';
import { aujourdhui, slugifier } from '../utils/format';
import { supprimerFichiersPhoto } from './photos';
import { supprimerVideo } from './videos';

/** Requête de base : publication + libellés de catégorie, ville, auteur et photo principale. */
const SELECT = `
  SELECT p.*,
    c.nom AS categorie_nom, c.slug AS categorie_slug, cp.nom AS rubrique_nom, cp.slug AS rubrique_slug,
    v.nom AS ville_nom, v.slug AS ville_slug,
    u.nom_affiche AS auteur_nom, u.type_compte AS auteur_type, u.cree_le AS auteur_depuis,
    (SELECT ROUND(AVG(e.note), 1) FROM evaluations e WHERE e.annonceur_id = p.utilisateur_id) AS note_moyenne,
    (SELECT COUNT(*) FROM evaluations e WHERE e.annonceur_id = p.utilisateur_id) AS note_nombre,
    (SELECT ph.fichier FROM photos ph WHERE ph.publication_id = p.id ORDER BY ph.ordre, ph.id LIMIT 1) AS photo_fichier,
    EXISTS (SELECT 1 FROM mises_en_avant m WHERE m.publication_id = p.id AND m.statut = 'active'
            AND m.fin > datetime('now')) AS sponsorise,
    EXISTS (SELECT 1 FROM videos vd WHERE vd.publication_id = p.id) AS a_video
  FROM publications p
  JOIN categories c ON c.id = p.categorie_id
  LEFT JOIN categories cp ON cp.id = c.parent_id
  JOIN villes v ON v.id = p.ville_id
  JOIN utilisateurs u ON u.id = p.utilisateur_id`;

/** Conditions d'une publication visible par le public. */
const VISIBLE = `p.statut = 'publiee' AND u.suspendu = 0`;
const NON_EXPIREE = `(p.date_fin IS NULL OR p.date_fin >= :aujourdhui)`;

export type Tri = 'recent' | 'prix_croissant' | 'prix_decroissant' | 'fin_proche';

export interface Filtres {
  type: TypePublication;
  q?: string;
  categorie?: string;
  ville?: string;
  prixMin?: number;
  prixMax?: number;
  tri?: Tri;
  inclureExpirees?: boolean;
  page?: number;
  parPage?: number;
}

export interface Resultats {
  publications: Publication[];
  total: number;
  page: number;
  pages: number;
}

type Params = Record<string, string | number | null>;

export function rechercher(f: Filtres): Resultats {
  const where = [VISIBLE, 'p.type = :type'];
  const params: Params = { type: f.type };

  if (!f.inclureExpirees) {
    where.push(NON_EXPIREE);
    params.aujourdhui = aujourdhui();
  }
  if (f.q?.trim()) {
    const mots = f.q.trim().split(/\s+/).slice(0, 6);
    mots.forEach((mot, i) => {
      where.push(
        `(p.titre LIKE :q${i} ESCAPE '\\' OR p.description LIKE :q${i} ESCAPE '\\' OR p.enseigne LIKE :q${i} ESCAPE '\\' OR p.quartier LIKE :q${i} ESCAPE '\\')`,
      );
      params[`q${i}`] = `%${mot.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
    });
  }
  if (f.categorie) {
    // Une rubrique inclut toutes ses sous-catégories.
    where.push('(c.slug = :categorie OR cp.slug = :categorie)');
    params.categorie = f.categorie;
  }
  if (f.ville) {
    where.push('v.slug = :ville');
    params.ville = f.ville;
  }
  if (f.prixMin !== undefined) {
    where.push('p.prix >= :prixMin');
    params.prixMin = f.prixMin;
  }
  if (f.prixMax !== undefined) {
    where.push('p.prix <= :prixMax');
    params.prixMax = f.prixMax;
  }

  const ordre: Record<Tri, string> = {
    recent: 'p.publie_le DESC',
    prix_croissant: 'p.prix IS NULL, p.prix ASC, p.publie_le DESC',
    prix_decroissant: 'p.prix IS NULL, p.prix DESC, p.publie_le DESC',
    fin_proche: 'p.date_fin IS NULL, p.date_fin ASC, p.publie_le DESC',
  };

  const parPage = f.parPage ?? 12;
  const clause = where.join(' AND ');
  const total = (
    db()
      .prepare(
        `SELECT COUNT(*) AS n FROM publications p JOIN categories c ON c.id = p.categorie_id
         LEFT JOIN categories cp ON cp.id = c.parent_id
         JOIN villes v ON v.id = p.ville_id JOIN utilisateurs u ON u.id = p.utilisateur_id WHERE ${clause}`,
      )
      .get(params) as { n: number }
  ).n;
  const pages = Math.max(1, Math.ceil(total / parPage));
  const page = Math.min(Math.max(1, f.page ?? 1), pages);

  const publications = db()
    .prepare(`${SELECT} WHERE ${clause} ORDER BY sponsorise DESC, ${ordre[f.tri ?? 'recent']} LIMIT :limite OFFSET :decalage`)
    .all({ ...params, limite: parPage, decalage: (page - 1) * parPage }) as unknown as Publication[];

  return { publications, total, page, pages };
}

/** Dernières publications en ligne (accueil). */
export function dernieres(type: TypePublication, limite = 8): Publication[] {
  return db()
    .prepare(`${SELECT} WHERE ${VISIBLE} AND p.type = :type AND ${NON_EXPIREE}
              ORDER BY sponsorise DESC, p.publie_le DESC LIMIT :limite`)
    .all({ type, limite, aujourdhui: aujourdhui() }) as unknown as Publication[];
}

/** Annonces et bons plans publiés ces derniers jours (page « Nouveautés »). */
export function nouveautes(jours = 7, limite = 48): Publication[] {
  return db()
    .prepare(`${SELECT} WHERE ${VISIBLE} AND ${NON_EXPIREE} AND p.publie_le >= datetime('now', :depuis)
              ORDER BY p.publie_le DESC LIMIT :limite`)
    .all({ depuis: `-${jours} days`, limite, aujourdhui: aujourdhui() }) as unknown as Publication[];
}

export function parSlug(slug: string): Publication | undefined {
  return db().prepare(`${SELECT} WHERE p.slug = ?`).get(slug) as Publication | undefined;
}

export function parId(id: number): Publication | undefined {
  return db().prepare(`${SELECT} WHERE p.id = ?`).get(id) as Publication | undefined;
}

/** Une publication est-elle consultable par le public ? */
export function estPublique(p: Publication): boolean {
  return p.statut === 'publiee' || p.statut === 'cloturee';
}

export function photosDe(publicationId: number): Photo[] {
  return db()
    .prepare('SELECT * FROM photos WHERE publication_id = ? ORDER BY ordre, id')
    .all(publicationId) as unknown as Photo[];
}

export function similaires(p: Publication, limite = 4): Publication[] {
  return db()
    .prepare(`${SELECT} WHERE ${VISIBLE} AND p.type = :type AND p.categorie_id = :categorie AND p.id != :id
              AND ${NON_EXPIREE}
              ORDER BY (p.ville_id = :ville) DESC, p.publie_le DESC LIMIT :limite`)
    .all({ type: p.type, categorie: p.categorie_id, id: p.id, ville: p.ville_id, limite, aujourdhui: aujourdhui() }) as unknown as Publication[];
}

export function deUtilisateur(utilisateurId: number): Publication[] {
  return db()
    .prepare(`${SELECT} WHERE p.utilisateur_id = ? ORDER BY p.modifie_le DESC`)
    .all(utilisateurId) as unknown as Publication[];
}

export function parStatut(statut: StatutPublication, limite = 100): Publication[] {
  return db()
    .prepare(`${SELECT} WHERE p.statut = ? ORDER BY p.modifie_le ASC LIMIT ?`)
    .all(statut, limite) as unknown as Publication[];
}

export function compterParStatut(): Record<StatutPublication, number> {
  const lignes = db().prepare('SELECT statut, COUNT(*) AS n FROM publications GROUP BY statut').all() as Array<{
    statut: StatutPublication;
    n: number;
  }>;
  const res: Record<StatutPublication, number> = { brouillon: 0, en_attente: 0, publiee: 0, refusee: 0, cloturee: 0 };
  for (const l of lignes) res[l.statut] = l.n;
  return res;
}

/* ------------------------------ Écriture ------------------------------- */

export interface DonneesPublication {
  type: TypePublication;
  nature: 'offre' | 'demande';
  categorie_id: number;
  ville_id: number;
  quartier: string | null;
  titre: string;
  description: string;
  prix: number | null;
  /** Prix avant réduction, affiché barré. */
  prix_avant: number | null;
  prix_a_debattre: boolean;
  enseigne: string | null;
  avantage: string | null;
  conditions: string | null;
  lien: string | null;
  date_fin: string | null;
  date_limite: string | null;
  contact_telephone: string | null;
  contact_whatsapp: string | null;
  contact_email: string | null;
  /** L'annonceur demande la vérification de l'annonce par l'équipe. */
  demande_verification: boolean;
}

function valeurs(d: DonneesPublication) {
  const bonPlan = d.type === 'bon_plan';
  return {
    type: d.type,
    nature: bonPlan ? 'offre' : d.nature,
    categorie_id: d.categorie_id,
    ville_id: d.ville_id,
    quartier: d.quartier,
    titre: d.titre,
    description: d.description,
    prix: d.prix,
    prix_avant: d.prix_avant,
    prix_a_debattre: d.prix_a_debattre ? 1 : 0,
    enseigne: bonPlan ? d.enseigne : null,
    avantage: bonPlan ? d.avantage : null,
    conditions: bonPlan ? d.conditions : null,
    lien: d.lien,
    date_fin: bonPlan ? d.date_fin : null,
    date_limite: bonPlan ? null : d.date_limite,
    contact_telephone: d.contact_telephone,
    contact_whatsapp: d.contact_whatsapp,
    contact_email: d.contact_email,
    verification: d.demande_verification ? 'demandee' : 'aucune',
  };
}

/**
 * Valeur SQL de la colonne `verification` : une publication de l'administrateur
 * porte toujours la mention « Vérifiée » ; sinon, la demande de l'annonceur.
 * Attend les paramètres `:utilisateur_id` (auteur) et `:verification`.
 */
const VERIFICATION_SELON_AUTEUR = `CASE WHEN (SELECT role FROM utilisateurs WHERE id = :utilisateur_id) = 'admin'
          THEN 'verifiee' ELSE :verification END`;

/** Crée une publication à l'état de brouillon (l'aperçu permet ensuite de la soumettre). */
export function creerPublication(d: DonneesPublication, utilisateurId: number): Publication {
  return transaction(() => {
    const r = db()
      .prepare(
        `INSERT INTO publications (slug, utilisateur_id, type, nature, categorie_id, ville_id, quartier, titre, description,
          prix, prix_avant, prix_a_debattre, enseigne, avantage, conditions, lien, date_fin, date_limite, contact_telephone, contact_whatsapp, contact_email, verification)
         VALUES (:slug, :utilisateur_id, :type, :nature, :categorie_id, :ville_id, :quartier, :titre, :description,
          :prix, :prix_avant, :prix_a_debattre, :enseigne, :avantage, :conditions, :lien, :date_fin, :date_limite, :contact_telephone, :contact_whatsapp, :contact_email,
          ${VERIFICATION_SELON_AUTEUR})`,
      )
      .run({ ...valeurs(d), slug: `tmp-${crypto.randomUUID()}`, utilisateur_id: utilisateurId });
    const id = Number(r.lastInsertRowid);
    db().prepare(`UPDATE publications SET verifiee_le = datetime('now') WHERE id = ? AND verification = 'verifiee'`).run(id);
    db().prepare('UPDATE publications SET slug = ? WHERE id = ?').run(`${slugifier(d.titre) || 'publication'}-${id}`, id);
    return parId(id)!;
  });
}

/**
 * Modifie une publication. Une publication déjà en ligne repasse en validation
 * si la modération a priori est active.
 */
export function modifierPublication(id: number, d: DonneesPublication, statutApres?: StatutPublication): void {
  db()
    .prepare(
      `UPDATE publications SET type = :type, nature = :nature, categorie_id = :categorie_id, ville_id = :ville_id,
        quartier = :quartier, titre = :titre, description = :description, prix = :prix, prix_avant = :prix_avant, prix_a_debattre = :prix_a_debattre,
        enseigne = :enseigne, avantage = :avantage, conditions = :conditions, lien = :lien, date_fin = :date_fin, date_limite = :date_limite,
        contact_telephone = :contact_telephone, contact_whatsapp = :contact_whatsapp, contact_email = :contact_email,
        -- Toute modification d'une annonce vérifiée demande une nouvelle vérification,
        -- sauf pour une publication de l'administrateur, qui reste toujours vérifiée.
        verification = ${VERIFICATION_SELON_AUTEUR},
        verifiee_le = CASE WHEN (SELECT role FROM utilisateurs WHERE id = publications.utilisateur_id) = 'admin'
          THEN COALESCE(verifiee_le, datetime('now')) ELSE NULL END,
        modifie_le = datetime('now') WHERE id = :id`,
    )
    .run({ ...valeurs(d), id, utilisateur_id: parId(id)?.utilisateur_id ?? 0 });
  if (statutApres) changerStatut(id, statutApres);
}

/**
 * Décision de l'équipe sur une annonce dont la vérification est demandée :
 * certifiée (badge vert) ou validée sans badge. Dans les deux cas, l'annonce est publiée.
 */
export function decisionVerification(id: number, certifiee: boolean): void {
  db()
    .prepare(
      `UPDATE publications SET verification = :verification,
         verifiee_le = CASE WHEN :verification = 'verifiee' THEN datetime('now') ELSE NULL END
       WHERE id = :id`,
    )
    .run({ id, verification: certifiee ? 'verifiee' : 'refusee' });
  changerStatut(id, 'publiee');
}

export function changerStatut(id: number, statut: StatutPublication, motifRefus?: string): void {
  db()
    .prepare(
      `UPDATE publications SET statut = :statut, modifie_le = datetime('now'),
        motif_refus = :motif,
        publie_le = CASE WHEN :statut = 'publiee' AND publie_le IS NULL THEN datetime('now') ELSE publie_le END
       WHERE id = :id`,
    )
    .run({ statut, id, motif: statut === 'refusee' ? (motifRefus ?? null) : null });
}

export async function supprimerPublication(id: number): Promise<void> {
  const photos = photosDe(id);
  await supprimerVideo(id);
  db().prepare('DELETE FROM publications WHERE id = ?').run(id);
  await Promise.all(photos.map((p) => supprimerFichiersPhoto(p.fichier)));
}
