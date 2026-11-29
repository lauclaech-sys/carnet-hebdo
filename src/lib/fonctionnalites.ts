/**
 * Fonctionnalités prévues mais pas encore ouvertes.
 *
 * Les tables correspondantes existent déjà dans la base (migration 2 de `db/schema.ts`) :
 * - alertes                  → table `alertes`
 * - messagerie               → tables `conversations`, `conversation_participants`, `messages`
 * - mise en avant (payante)  → tables `options_mise_en_avant`, `mises_en_avant`
 *   (les cartes affichent déjà le badge « Sponsorisé » et les résultats remontent
 *   les publications ayant une mise en avant active).
 *
 * Pour ouvrir une fonctionnalité : passer son indicateur à `true`, créer ses pages
 * (ex. `src/pages/mon-espace/alertes.astro`, `src/pages/mon-espace/messages/…`)
 * et ajouter l'onglet correspondant dans `src/components/espace/OngletsEspace.astro`.
 */
export const FONCTIONNALITES = {
  alertes: false,
  messagerie: false,
  miseEnAvant: false,
  comptesProfessionnels: false,
  /**
   * Vérification des annonces payante. Aujourd'hui gratuite : la case du formulaire
   * passe l'annonce en « verification = demandee ». Pour la rendre payante, brancher
   * ici un paiement avant la soumission (le tarif pourra être une ligne de
   * options_mise_en_avant, code « verification »).
   */
  verificationPayante: false,
} as const;
