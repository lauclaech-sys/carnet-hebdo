import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt) as (mdp: string, sel: Buffer, longueur: number) => Promise<Buffer>;
const LONGUEUR_CLE = 64;

/** Hache un mot de passe avec scrypt (module natif de Node, sans dépendance). */
export async function hacherMotDePasse(motDePasse: string): Promise<string> {
  const sel = randomBytes(16);
  const cle = await scryptAsync(motDePasse, sel, LONGUEUR_CLE);
  return `scrypt$${sel.toString('base64')}$${cle.toString('base64')}`;
}

/** Vérifie un mot de passe en temps constant. */
export async function verifierMotDePasse(motDePasse: string, hash: string): Promise<boolean> {
  const [algo, selB64, cleB64] = hash.split('$');
  if (algo !== 'scrypt' || !selB64 || !cleB64) return false;
  const attendu = Buffer.from(cleB64, 'base64');
  const calcule = await scryptAsync(motDePasse, Buffer.from(selB64, 'base64'), attendu.length);
  return calcule.length === attendu.length && timingSafeEqual(calcule, attendu);
}
