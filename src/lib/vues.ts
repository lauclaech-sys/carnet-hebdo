/**
 * Comptage des vues d'une annonce.
 *
 * Une vue est comptée quand un visiteur ouvre la fiche et y reste au moins 2 secondes
 * (signal envoyé par le navigateur : les robots et aperçus de liens ne comptent pas),
 * une seule fois par visiteur, par annonce et par jour. L'annonceur et les
 * administrateurs ne sont pas comptés.
 *
 * Aucun cookie : le visiteur est reconnu par une empreinte anonyme (SHA-256 de son
 * adresse IP, de son navigateur, du jour et d'un sel aléatoire propre au serveur),
 * qui change chaque jour et ne permet pas de retrouver l'IP.
 */
import { createHash, randomBytes } from 'node:crypto';
import { db, transaction } from './db';
import { aujourdhui } from '../utils/format';

/** Sel tiré au démarrage du serveur : les empreintes ne peuvent pas être recalculées. */
const SEL = randomBytes(16).toString('hex');

const ROBOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|skype|curl|wget|python|httpclient|headless|lighthouse/i;

export function estUnRobot(userAgent: string | null): boolean {
  return !userAgent || ROBOTS.test(userAgent);
}

/** Adresse IP du visiteur (derrière le proxy de l'hébergeur). */
export function adresseVisiteur(request: Request, adresseDirecte: string | undefined): string {
  const transmise = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return transmise || request.headers.get('x-real-ip') || adresseDirecte || 'inconnue';
}

/**
 * Enregistre une vue si elle n'a pas déjà été comptée aujourd'hui pour ce visiteur.
 * Renvoie true si une nouvelle vue a été comptée.
 */
export function enregistrerVue(publicationId: number, ip: string, userAgent: string): boolean {
  const jour = aujourdhui();
  const empreinte = createHash('sha256').update(`${SEL}|${jour}|${ip}|${userAgent}`).digest('hex').slice(0, 32);
  return transaction(() => {
    const r = db()
      .prepare('INSERT OR IGNORE INTO vues (publication_id, empreinte, jour) VALUES (?, ?, ?)')
      .run(publicationId, empreinte, jour);
    if (r.changes === 0) return false;
    db().prepare('UPDATE publications SET vues = vues + 1 WHERE id = ?').run(publicationId);
    // Les empreintes anciennes ne servent plus : on ne garde que les 2 derniers jours.
    db().prepare("DELETE FROM vues WHERE jour < date(?, '-1 day')").run(jour);
    return true;
  });
}
