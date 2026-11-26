import { db } from './db';
import type { Categorie, TypePublication, Ville } from './types';
import { slugifier } from '../utils/format';

/* ------------------------------- Villes -------------------------------- */

export function listerVilles(toutes = false): Ville[] {
  return db()
    .prepare(`SELECT * FROM villes ${toutes ? '' : 'WHERE active = 1'} ORDER BY ordre, nom`)
    .all() as unknown as Ville[];
}

export function villeParSlug(slug: string): Ville | undefined {
  return db().prepare('SELECT * FROM villes WHERE slug = ? AND active = 1').get(slug) as Ville | undefined;
}

export interface DonneesVille {
  nom: string;
  departement?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  principale: boolean;
  ordre: number;
  active: boolean;
}

export function enregistrerVille(d: DonneesVille, id?: number): void {
  const valeurs = [
    d.nom,
    d.departement ?? null,
    d.latitude ?? null,
    d.longitude ?? null,
    d.principale ? 1 : 0,
    d.ordre,
    d.active ? 1 : 0,
  ];
  if (id) {
    db()
      .prepare('UPDATE villes SET nom = ?, departement = ?, latitude = ?, longitude = ?, principale = ?, ordre = ?, active = ? WHERE id = ?')
      .run(...valeurs, id);
  } else {
    db()
      .prepare('INSERT INTO villes (nom, departement, latitude, longitude, principale, ordre, active, slug) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(...valeurs, slugUnique('villes', d.nom));
  }
}

/** Supprime une ville si aucune publication ne l'utilise, sinon la désactive. */
export function supprimerVille(id: number): 'supprimee' | 'desactivee' {
  const n = (db().prepare('SELECT COUNT(*) AS n FROM publications WHERE ville_id = ?').get(id) as { n: number }).n;
  if (n > 0) {
    db().prepare('UPDATE villes SET active = 0 WHERE id = ?').run(id);
    return 'desactivee';
  }
  db().prepare('DELETE FROM villes WHERE id = ?').run(id);
  return 'supprimee';
}

/* ----------------------------- Catégories ------------------------------ */

export function listerCategories(type?: TypePublication, toutes = false): Categorie[] {
  const conditions: string[] = [];
  const params: string[] = [];
  if (!toutes) conditions.push('active = 1');
  if (type) {
    conditions.push("(usage = 'tous' OR usage = ?)");
    params.push(type);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db().prepare(`SELECT * FROM categories ${where} ORDER BY ordre, nom`).all(...params) as unknown as Categorie[];
}

export function categorieParSlug(slug: string): Categorie | undefined {
  return db().prepare('SELECT * FROM categories WHERE slug = ? AND active = 1').get(slug) as Categorie | undefined;
}

/** Nombre de publications en ligne par catégorie (pour l'accueil). */
export function compterParCategorie(type: TypePublication): Map<number, number> {
  const lignes = db()
    .prepare(
      `SELECT categorie_id AS id, COUNT(*) AS n FROM publications
       WHERE statut = 'publiee' AND type = ? GROUP BY categorie_id`,
    )
    .all(type) as Array<{ id: number; n: number }>;
  return new Map(lignes.map((l) => [l.id, l.n]));
}

export interface DonneesCategorie {
  nom: string;
  description?: string | null;
  usage: Categorie['usage'];
  ordre: number;
  active: boolean;
}

export function enregistrerCategorie(d: DonneesCategorie, id?: number): void {
  const valeurs = [d.nom, d.description ?? null, d.usage, d.ordre, d.active ? 1 : 0];
  if (id) {
    db().prepare('UPDATE categories SET nom = ?, description = ?, usage = ?, ordre = ?, active = ? WHERE id = ?').run(...valeurs, id);
  } else {
    db()
      .prepare('INSERT INTO categories (nom, description, usage, ordre, active, slug) VALUES (?, ?, ?, ?, ?, ?)')
      .run(...valeurs, slugUnique('categories', d.nom));
  }
}

export function supprimerCategorie(id: number): 'supprimee' | 'desactivee' {
  const n = (db().prepare('SELECT COUNT(*) AS n FROM publications WHERE categorie_id = ?').get(id) as { n: number }).n;
  if (n > 0) {
    db().prepare('UPDATE categories SET active = 0 WHERE id = ?').run(id);
    return 'desactivee';
  }
  db().prepare('DELETE FROM categories WHERE id = ?').run(id);
  return 'supprimee';
}

function slugUnique(table: 'villes' | 'categories', nom: string): string {
  const base = slugifier(nom) || 'element';
  let slug = base;
  for (let i = 2; db().prepare(`SELECT 1 FROM ${table} WHERE slug = ?`).get(slug); i++) slug = `${base}-${i}`;
  return slug;
}
