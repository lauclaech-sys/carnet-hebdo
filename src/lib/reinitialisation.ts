/**
 * Mot de passe oublié : lien de réinitialisation à usage unique, valable 1 heure.
 * Le jeton n'est jamais stocké en clair (seulement son empreinte SHA-256).
 */
import { createHash, randomBytes } from 'node:crypto';
import { db, transaction } from './db';
import { hacherMotDePasse } from './motDePasse';
import { envoyerEmail, gabaritEmail } from './email';
import type { Utilisateur } from './types';

const DUREE_VALIDITE_MINUTES = 60;
/** Au plus 3 e-mails par compte et par heure (contre les abus). */
const MAX_DEMANDES_PAR_HEURE = 3;

const hacher = (jeton: string) => createHash('sha256').update(jeton).digest('hex');

/**
 * Traite une demande « mot de passe oublié » pour une adresse e-mail.
 * Ne révèle jamais si le compte existe : l'appelant affiche toujours le même message.
 */
export async function demanderReinitialisation(email: string, origine: string): Promise<void> {
  db().prepare("DELETE FROM reinitialisations_mdp WHERE expire_le <= datetime('now', '-1 day')").run();

  const u = db().prepare('SELECT * FROM utilisateurs WHERE email = ? AND suspendu = 0').get(email.trim()) as Utilisateur | undefined;
  if (!u?.email) return;

  const recentes = (
    db()
      .prepare("SELECT COUNT(*) AS n FROM reinitialisations_mdp WHERE utilisateur_id = ? AND cree_le > datetime('now', '-1 hour')")
      .get(u.id) as { n: number }
  ).n;
  if (recentes >= MAX_DEMANDES_PAR_HEURE) return;

  const jeton = randomBytes(32).toString('base64url');
  db()
    .prepare(
      `INSERT INTO reinitialisations_mdp (jeton_hash, utilisateur_id, expire_le) VALUES (?, ?, datetime('now', '+${DUREE_VALIDITE_MINUTES} minutes'))`,
    )
    .run(hacher(jeton), u.id);

  const lien = `${origine}/mot-de-passe/nouveau?jeton=${jeton}`;
  await envoyerEmail({
    a: u.email,
    sujet: 'Réinitialisez votre mot de passe Carnet Hebdo',
    texte: [
      `Bonjour ${u.nom_affiche},`,
      '',
      'Vous avez demandé à changer le mot de passe de votre compte Carnet Hebdo.',
      `Pour en choisir un nouveau, ouvrez ce lien (valable ${DUREE_VALIDITE_MINUTES} minutes, une seule fois) :`,
      lien,
      '',
      'Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail : votre mot de passe ne change pas.',
      '',
      'L’équipe Carnet Hebdo',
    ].join('\n'),
    html: gabaritEmail(
      'Réinitialisez votre mot de passe',
      [
        `Bonjour ${u.nom_affiche},`,
        'Vous avez demandé à changer le mot de passe de votre compte Carnet Hebdo.',
        `Ce lien est valable ${DUREE_VALIDITE_MINUTES} minutes et ne peut servir qu’une seule fois.`,
        'Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail : votre mot de passe ne change pas.',
      ],
      { libelle: 'Choisir un nouveau mot de passe', url: lien },
    ),
  });
}

/** Utilisateur correspondant à un lien encore valable, ou undefined. */
export function utilisateurDuLien(jeton: string | null | undefined): Utilisateur | undefined {
  if (!jeton) return undefined;
  return db()
    .prepare(
      `SELECT u.* FROM reinitialisations_mdp r JOIN utilisateurs u ON u.id = r.utilisateur_id
       WHERE r.jeton_hash = ? AND r.expire_le > datetime('now') AND u.suspendu = 0`,
    )
    .get(hacher(jeton)) as Utilisateur | undefined;
}

/**
 * Enregistre le nouveau mot de passe, invalide tous les liens de ce compte
 * et ferme toutes ses sessions ouvertes (sur tous les appareils).
 */
export async function reinitialiserMotDePasse(utilisateurId: number, nouveau: string): Promise<void> {
  const hash = await hacherMotDePasse(nouveau);
  transaction(() => {
    db().prepare('UPDATE utilisateurs SET mot_de_passe_hash = ? WHERE id = ?').run(hash, utilisateurId);
    db().prepare('DELETE FROM reinitialisations_mdp WHERE utilisateur_id = ?').run(utilisateurId);
    db().prepare('DELETE FROM sessions WHERE utilisateur_id = ?').run(utilisateurId);
  });
}
