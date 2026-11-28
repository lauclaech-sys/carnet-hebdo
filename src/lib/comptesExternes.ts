import { createHash } from 'node:crypto';
import { db } from './db';
import type { Utilisateur } from './types';
import type { Fournisseur, ProfilExterne } from './oauth';
import { nouveauJeton } from './oauth';
import { normaliserTelephone } from './auth';

/** Valeur stockée à la place d'un mot de passe pour un compte créé via Google, Facebook ou TikTok. */
export const SANS_MOT_DE_PASSE = 'aucun$';
export const COOKIE_INSCRIPTION = 'carnet_inscription_externe';

const hacher = (jeton: string) => createHash('sha256').update(jeton).digest('hex');

export function utilisateurDuCompteExterne(f: Fournisseur, idExterne: string): Utilisateur | undefined {
  return db()
    .prepare(
      `SELECT u.* FROM comptes_externes c JOIN utilisateurs u ON u.id = c.utilisateur_id
       WHERE c.fournisseur = ? AND c.id_externe = ?`,
    )
    .get(f, idExterne) as Utilisateur | undefined;
}

export function relierCompteExterne(f: Fournisseur, idExterne: string, utilisateurId: number): void {
  db()
    .prepare('INSERT OR IGNORE INTO comptes_externes (fournisseur, id_externe, utilisateur_id) VALUES (?, ?, ?)')
    .run(f, idExterne, utilisateurId);
}

export function comptesExternesDe(utilisateurId: number): Fournisseur[] {
  return (
    db().prepare('SELECT fournisseur FROM comptes_externes WHERE utilisateur_id = ? ORDER BY fournisseur').all(utilisateurId) as Array<{
      fournisseur: Fournisseur;
    }>
  ).map((l) => l.fournisseur);
}

export function utilisateurParEmail(email: string): Utilisateur | undefined {
  return db().prepare('SELECT * FROM utilisateurs WHERE email = ?').get(email) as Utilisateur | undefined;
}

/* -------------------- Inscription à finaliser (10 minutes) -------------------- */

export interface InscriptionExterne {
  fournisseur: Fournisseur;
  id_externe: string;
  nom: string | null;
  email: string | null;
  retour: string | null;
}

export function ouvrirInscriptionExterne(f: Fournisseur, profil: ProfilExterne, retour: string): string {
  db().prepare("DELETE FROM inscriptions_externes WHERE expire_le <= datetime('now')").run();
  const jeton = nouveauJeton();
  db()
    .prepare(
      `INSERT INTO inscriptions_externes (jeton_hash, fournisseur, id_externe, nom, email, retour, expire_le)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now', '+15 minutes'))`,
    )
    .run(hacher(jeton), f, profil.id, profil.nom, profil.email, retour);
  return jeton;
}

export function lireInscriptionExterne(jeton: string | undefined): InscriptionExterne | undefined {
  if (!jeton) return undefined;
  return db()
    .prepare(
      `SELECT fournisseur, id_externe, nom, email, retour FROM inscriptions_externes
       WHERE jeton_hash = ? AND expire_le > datetime('now')`,
    )
    .get(hacher(jeton)) as InscriptionExterne | undefined;
}

export function fermerInscriptionExterne(jeton: string): void {
  db().prepare('DELETE FROM inscriptions_externes WHERE jeton_hash = ?').run(hacher(jeton));
}

/** Crée le compte Carnet Hebdo et le relie au compte externe. */
export function creerUtilisateurExterne(
  ins: InscriptionExterne,
  d: { nom_affiche: string; email: string | null; telephone: string | null; ville_id: number },
): number {
  const tel = d.telephone ? normaliserTelephone(d.telephone) : null;
  const r = db()
    .prepare(
      `INSERT INTO utilisateurs (nom_affiche, email, telephone, mot_de_passe_hash, ville_id, whatsapp, contact_email)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(d.nom_affiche, d.email, tel, SANS_MOT_DE_PASSE, d.ville_id, tel, tel ? 0 : 1);
  const id = Number(r.lastInsertRowid);
  relierCompteExterne(ins.fournisseur, ins.id_externe, id);
  return id;
}

/** Le compte a-t-il un mot de passe (sinon, connexion uniquement via un service externe) ? */
export function aUnMotDePasse(utilisateurId: number): boolean {
  const l = db().prepare('SELECT mot_de_passe_hash AS h FROM utilisateurs WHERE id = ?').get(utilisateurId) as { h: string } | undefined;
  return !!l && l.h.startsWith('scrypt$');
}
