import { MODERATION_A_PRIORI } from 'astro:env/server';
import type { StatutPublication } from './types';

/** Les publications sont-elles validées par un administrateur avant d'être en ligne ? */
export const moderationAPriori = MODERATION_A_PRIORI !== '0';

/** Statut d'une publication soumise (ou modifiée) par un membre. */
export function statutApresSoumission(estAdmin = false): StatutPublication {
  return moderationAPriori && !estAdmin ? 'en_attente' : 'publiee';
}
