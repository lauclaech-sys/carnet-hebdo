/**
 * Date limite de candidature des offres d'emploi.
 * Une offre dont la date limite est dépassée depuis DELAI_RETRAIT_JOURS jours
 * est clôturée automatiquement : elle disparaît du site, l'annonceur la garde
 * dans « Mon espace ».
 */
import { db } from './db';
import { aujourdhui } from '../utils/format';

/** Sous-catégories d'Emploi qui proposent une date limite (pas les demandes d'emploi). */
export const SLUGS_DATE_LIMITE = new Set([
  'offres-cdi',
  'offres-cdd',
  'offres-interim',
  'offres-independants-et-missions',
  'apprentissage-et-stages',
  'benevolat',
  'formation-professionnelle',
]);

/** Nombre de jours après la date limite avant le retrait automatique. */
export const DELAI_RETRAIT_JOURS = 2;

/** Décale une date AAAA-MM-JJ d'un nombre de jours. */
export function decalerJours(date: string, jours: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

/** Date limite dépassée (les candidatures sont closes) ? */
export function candidaturesCloses(dateLimite: string | null | undefined): boolean {
  return !!dateLimite && dateLimite < aujourdhui();
}

/**
 * Clôture les offres dont la date limite est dépassée depuis plus de
 * DELAI_RETRAIT_JOURS jours (date limite le 10 → retrait le 13).
 * Renvoie le nombre d'offres clôturées.
 */
export function cloturerOffresEchues(): number {
  const seuil = decalerJours(aujourdhui(), -DELAI_RETRAIT_JOURS);
  const r = db()
    .prepare(
      `UPDATE publications SET statut = 'cloturee', modifie_le = datetime('now')
       WHERE statut IN ('publiee', 'en_attente') AND date_limite IS NOT NULL AND date_limite < ?`,
    )
    .run(seuil);
  return Number(r.changes);
}
