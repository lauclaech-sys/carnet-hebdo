import { db } from './db';
import type { Categorie, Rubrique, TypePublication, Ville } from './types';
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

/**
 * Catégories organisées en rubriques : chaque rubrique (sans parent) avec ses
 * sous-catégories, dans l'ordre d'affichage.
 */
export function arbreCategories(type?: TypePublication, toutes = false): Rubrique[] {
  const liste = listerCategories(type, toutes);
  const rubriques: Rubrique[] = liste.filter((c) => c.parent_id === null).map((c) => ({ ...c, enfants: [] }));
  const parId = new Map(rubriques.map((r) => [r.id, r]));
  for (const c of liste) if (c.parent_id !== null) parId.get(c.parent_id)?.enfants.push(c);
  // Une rubrique sans sous-catégorie visible n'est gardée que si elle accepte des publications.
  return rubriques.filter((r) => r.enfants.length > 0 || !aDesEnfants(r.id));
}

function aDesEnfants(id: number): boolean {
  return !!db().prepare('SELECT 1 FROM categories WHERE parent_id = ? LIMIT 1').get(id);
}

/** Catégories où l'on peut classer une publication : sous-catégories, ou rubriques sans sous-catégorie. */
export function categoriesClassables(type?: TypePublication, toutes = false): Categorie[] {
  return arbreCategories(type, toutes).flatMap((r) => (r.enfants.length ? r.enfants : [r]));
}

/** Nombre de publications en ligne par rubrique (sous-catégories comprises), pour l'accueil. */
export function compterParRubrique(type: TypePublication): Map<number, number> {
  const lignes = db()
    .prepare(
      `SELECT COALESCE(c.parent_id, c.id) AS id, COUNT(*) AS n
       FROM publications p JOIN categories c ON c.id = p.categorie_id
       WHERE p.statut = 'publiee' AND p.type = ? GROUP BY COALESCE(c.parent_id, c.id)`,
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
  /** Rubrique parente ; null pour créer ou garder une rubrique. */
  parent_id: number | null;
}

export function enregistrerCategorie(d: DonneesCategorie, id?: number): void {
  // Deux niveaux seulement : le parent doit être une rubrique, et une rubrique
  // qui a des sous-catégories ne peut pas devenir elle-même une sous-catégorie.
  let parent = d.parent_id;
  if (parent !== null) {
    const p = db().prepare('SELECT parent_id FROM categories WHERE id = ?').get(parent) as { parent_id: number | null } | undefined;
    if (!p || p.parent_id !== null || parent === id || (id && aDesEnfants(id))) parent = null;
  }
  const valeurs = [d.nom, d.description ?? null, d.usage, d.ordre, d.active ? 1 : 0, parent];
  if (id) {
    db()
      .prepare('UPDATE categories SET nom = ?, description = ?, usage = ?, ordre = ?, active = ?, parent_id = ? WHERE id = ?')
      .run(...valeurs, id);
  } else {
    db()
      .prepare('INSERT INTO categories (nom, description, usage, ordre, active, parent_id, slug) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(...valeurs, slugUnique('categories', d.nom));
  }
}

export function supprimerCategorie(id: number): 'supprimee' | 'desactivee' {
  const n = (db().prepare('SELECT COUNT(*) AS n FROM publications WHERE categorie_id = ?').get(id) as { n: number }).n;
  // Une rubrique qui contient encore des sous-catégories est seulement désactivée.
  if (n > 0 || aDesEnfants(id)) {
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
