import type { AstroCookies } from 'astro';
import { createHash, randomBytes } from 'node:crypto';
import { db } from './db';
import type { Utilisateur } from './types';
import { hacherMotDePasse, verifierMotDePasse } from './motDePasse';

export const COOKIE_SESSION = 'carnet_session';
const DUREE_SESSION_JOURS = 30;

const hacher = (jeton: string) => createHash('sha256').update(jeton).digest('hex');

/** Normalise un numéro congolais : « +242 06 123 45 67 » → « 061234567 ». */
export function normaliserTelephone(valeur: string): string {
  let chiffres = valeur.replace(/\D/g, '');
  if (chiffres.startsWith('00242')) chiffres = chiffres.slice(5);
  else if (chiffres.startsWith('242') && chiffres.length > 9) chiffres = chiffres.slice(3);
  return chiffres;
}

export function telephoneValide(valeur: string): boolean {
  return /^0\d{8}$/.test(normaliserTelephone(valeur));
}

export function emailValide(valeur: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeur);
}

/** Retrouve un utilisateur par e-mail ou par téléphone. */
export function trouverParIdentifiant(identifiant: string): (Utilisateur & { mot_de_passe_hash: string }) | undefined {
  const id = identifiant.trim();
  const ligne = id.includes('@')
    ? db().prepare('SELECT * FROM utilisateurs WHERE email = ?').get(id)
    : db().prepare('SELECT * FROM utilisateurs WHERE telephone = ?').get(normaliserTelephone(id));
  return ligne as (Utilisateur & { mot_de_passe_hash: string }) | undefined;
}

export async function authentifier(identifiant: string, motDePasse: string): Promise<Utilisateur | null> {
  const u = trouverParIdentifiant(identifiant);
  // On vérifie un hash factice si l'utilisateur n'existe pas, pour ne pas révéler son existence par le temps de réponse.
  const ok = await verifierMotDePasse(motDePasse, u?.mot_de_passe_hash ?? 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$AAAA');
  if (!u || !ok || u.suspendu) return null;
  return u;
}

export interface Inscription {
  nom_affiche: string;
  email: string | null;
  telephone: string | null;
  mot_de_passe: string;
  ville_id: number;
}

export async function inscrire(d: Inscription): Promise<number> {
  const r = db()
    .prepare(
      `INSERT INTO utilisateurs (nom_affiche, email, telephone, mot_de_passe_hash, ville_id, whatsapp, contact_email)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      d.nom_affiche,
      d.email,
      d.telephone ? normaliserTelephone(d.telephone) : null,
      await hacherMotDePasse(d.mot_de_passe),
      d.ville_id,
      d.telephone ? normaliserTelephone(d.telephone) : null,
      d.telephone ? 0 : 1,
    );
  return Number(r.lastInsertRowid);
}

/* ------------------------------ Sessions ------------------------------- */

export function ouvrirSession(cookies: AstroCookies, utilisateurId: number, securise: boolean): void {
  const jeton = randomBytes(32).toString('base64url');
  const expire = new Date(Date.now() + DUREE_SESSION_JOURS * 86_400_000);
  db()
    .prepare("INSERT INTO sessions (id_hash, utilisateur_id, expire_le) VALUES (?, ?, datetime(?, 'unixepoch'))")
    .run(hacher(jeton), utilisateurId, Math.floor(expire.getTime() / 1000));
  cookies.set(COOKIE_SESSION, jeton, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: securise,
    expires: expire,
  });
}

export function fermerSession(cookies: AstroCookies): void {
  const jeton = cookies.get(COOKIE_SESSION)?.value;
  if (jeton) db().prepare('DELETE FROM sessions WHERE id_hash = ?').run(hacher(jeton));
  cookies.delete(COOKIE_SESSION, { path: '/' });
}

export function utilisateurDeSession(jeton: string | undefined): Utilisateur | null {
  if (!jeton) return null;
  const u = db()
    .prepare(
      `SELECT u.* FROM sessions s JOIN utilisateurs u ON u.id = s.utilisateur_id
       WHERE s.id_hash = ? AND s.expire_le > datetime('now') AND u.suspendu = 0`,
    )
    .get(hacher(jeton)) as (Utilisateur & { mot_de_passe_hash?: string }) | undefined;
  if (!u) return null;
  delete u.mot_de_passe_hash;
  return u;
}

/** Nettoyage occasionnel des sessions expirées. */
export function purgerSessions(): void {
  db().prepare("DELETE FROM sessions WHERE expire_le <= datetime('now')").run();
}

/** Évite les redirections ouvertes : n'accepte qu'un chemin interne. */
export function retourSur(valeur: string | null | undefined, defaut = '/mon-espace'): string {
  if (!valeur || !valeur.startsWith('/') || valeur.startsWith('//') || valeur.startsWith('/\\')) return defaut;
  return valeur;
}
