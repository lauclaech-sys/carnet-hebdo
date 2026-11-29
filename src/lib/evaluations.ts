import { db } from './db';

/**
 * Évaluation des annonceurs : chaque membre connecté donne une note de 1 à 5
 * étoiles à un annonceur (une seule note par personne, modifiable).
 */
export interface NoteAnnonceur {
  /** Moyenne des notes, arrondie au dixième ; null si personne n'a encore évalué. */
  moyenne: number | null;
  nombre: number;
}

export function noteAnnonceur(annonceurId: number): NoteAnnonceur {
  const r = db()
    .prepare('SELECT AVG(note) AS moyenne, COUNT(*) AS nombre FROM evaluations WHERE annonceur_id = ?')
    .get(annonceurId) as { moyenne: number | null; nombre: number };
  return { moyenne: r.moyenne === null ? null : Math.round(r.moyenne * 10) / 10, nombre: r.nombre };
}

/** Note déjà donnée par ce membre à cet annonceur (ou null). */
export function maNote(evaluateurId: number | undefined, annonceurId: number): number | null {
  if (!evaluateurId) return null;
  const r = db()
    .prepare('SELECT note FROM evaluations WHERE evaluateur_id = ? AND annonceur_id = ?')
    .get(evaluateurId, annonceurId) as { note: number } | undefined;
  return r?.note ?? null;
}

/** Enregistre ou remplace la note d'un membre pour un annonceur. */
export function noter(evaluateurId: number, annonceurId: number, note: number): void {
  db()
    .prepare(
      `INSERT INTO evaluations (evaluateur_id, annonceur_id, note) VALUES (?, ?, ?)
       ON CONFLICT (evaluateur_id, annonceur_id) DO UPDATE SET note = excluded.note, modifie_le = datetime('now')`,
    )
    .run(evaluateurId, annonceurId, note);
}
