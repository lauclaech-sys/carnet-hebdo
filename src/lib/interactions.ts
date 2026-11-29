import { db } from './db';
import type { MotifSignalement, Publication } from './types';

/* ------------------------------- Favoris ------------------------------- */

export function idsFavoris(utilisateurId: number | undefined): Set<number> {
  if (!utilisateurId) return new Set();
  const lignes = db().prepare('SELECT publication_id AS id FROM favoris WHERE utilisateur_id = ?').all(utilisateurId) as Array<{ id: number }>;
  return new Set(lignes.map((l) => l.id));
}

/** Ajoute ou retire un favori ; renvoie le nouvel état. */
export function basculerFavori(utilisateurId: number, publicationId: number): boolean {
  const r = db().prepare('DELETE FROM favoris WHERE utilisateur_id = ? AND publication_id = ?').run(utilisateurId, publicationId);
  if (r.changes > 0) return false;
  db().prepare('INSERT INTO favoris (utilisateur_id, publication_id) VALUES (?, ?)').run(utilisateurId, publicationId);
  return true;
}

export function favorisDe(utilisateurId: number): Publication[] {
  return db()
    .prepare(
      `SELECT p.*, c.nom AS categorie_nom, c.slug AS categorie_slug, cp.nom AS rubrique_nom, cp.slug AS rubrique_slug, v.nom AS ville_nom, v.slug AS ville_slug,
         u.nom_affiche AS auteur_nom, u.type_compte AS auteur_type, u.cree_le AS auteur_depuis,
         (SELECT ROUND(AVG(e.note), 1) FROM evaluations e WHERE e.annonceur_id = p.utilisateur_id) AS note_moyenne,
         (SELECT COUNT(*) FROM evaluations e WHERE e.annonceur_id = p.utilisateur_id) AS note_nombre,
         (SELECT ph.fichier FROM photos ph WHERE ph.publication_id = p.id ORDER BY ph.ordre, ph.id LIMIT 1) AS photo_fichier,
         0 AS sponsorise,
         EXISTS (SELECT 1 FROM videos vd WHERE vd.publication_id = p.id) AS a_video
       FROM favoris f
       JOIN publications p ON p.id = f.publication_id
       JOIN categories c ON c.id = p.categorie_id
       LEFT JOIN categories cp ON cp.id = c.parent_id
       JOIN villes v ON v.id = p.ville_id
       JOIN utilisateurs u ON u.id = p.utilisateur_id
       WHERE f.utilisateur_id = ? AND p.statut IN ('publiee', 'cloturee')
       ORDER BY f.cree_le DESC`,
    )
    .all(utilisateurId) as unknown as Publication[];
}

/* ---------------------------- Signalements ----------------------------- */

export function signaler(publicationId: number, motif: MotifSignalement, commentaire: string | null, utilisateurId?: number): void {
  db()
    .prepare('INSERT INTO signalements (publication_id, utilisateur_id, motif, commentaire) VALUES (?, ?, ?, ?)')
    .run(publicationId, utilisateurId ?? null, motif, commentaire);
}

export interface SignalementAdmin {
  id: number;
  publication_id: number;
  motif: MotifSignalement;
  commentaire: string | null;
  statut: 'ouvert' | 'traite' | 'rejete';
  cree_le: string;
  titre: string;
  slug: string;
  type: 'annonce' | 'bon_plan';
  statut_publication: string;
  signaleur: string | null;
}

export function listerSignalements(statut: 'ouvert' | 'traite' | 'rejete' = 'ouvert'): SignalementAdmin[] {
  return db()
    .prepare(
      `SELECT s.*, p.titre, p.slug, p.type, p.statut AS statut_publication, u.nom_affiche AS signaleur
       FROM signalements s JOIN publications p ON p.id = s.publication_id
       LEFT JOIN utilisateurs u ON u.id = s.utilisateur_id
       WHERE s.statut = ? ORDER BY s.cree_le DESC`,
    )
    .all(statut) as unknown as SignalementAdmin[];
}

export function compterSignalementsOuverts(): number {
  return (db().prepare("SELECT COUNT(*) AS n FROM signalements WHERE statut = 'ouvert'").get() as { n: number }).n;
}

export function traiterSignalement(id: number, statut: 'traite' | 'rejete'): void {
  db().prepare("UPDATE signalements SET statut = ?, traite_le = datetime('now') WHERE id = ?").run(statut, id);
}
