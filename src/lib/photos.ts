import sharp from 'sharp';
import { randomBytes } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { db, dossierPhotos } from './db';

export const MAX_PHOTOS = 5;
export const TAILLE_MAX_OCTETS = 10 * 1024 * 1024; // 10 Mo par photo
export const TYPES_ACCEPTES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

/**
 * Déclinaisons générées pour chaque photo (WebP, métadonnées EXIF supprimées) :
 * - l : grande (fiche), dans un cadre 1200 × 900, proportions conservées
 * - m : vignette 4:3 recadrée (cartes, galerie)
 * - s : petite vignette 4:3 (miniatures, administration)
 */
export const TAILLES = {
  l: { largeur: 1200, hauteur: 900, ajustement: 'inside' },
  m: { largeur: 640, hauteur: 480, ajustement: 'cover' },
  s: { largeur: 320, hauteur: 240, ajustement: 'cover' },
} as const;
export type Taille = keyof typeof TAILLES;

/** URL publique d'une déclinaison de photo. */
export function urlPhoto(fichier: string, taille: Taille = 'm'): string {
  return `/photos/${fichier}-${taille}.webp`;
}

/** Attribut srcset d'une photo au format 4:3. */
export function srcsetPhoto(fichier: string): string {
  return `${urlPhoto(fichier, 's')} 320w, ${urlPhoto(fichier, 'm')} 640w`;
}

/** Contrôle un fichier envoyé ; renvoie un message d'erreur ou null. */
export function verifierFichier(f: File): string | null {
  if (!TYPES_ACCEPTES.includes(f.type)) return `« ${f.name} » n'est pas une image JPEG, PNG, WebP ou AVIF.`;
  if (f.size > TAILLE_MAX_OCTETS) return `« ${f.name} » dépasse 10 Mo.`;
  return null;
}

/** Optimise et enregistre les photos d'une publication. */
export async function ajouterPhotos(publicationId: number, fichiers: File[]): Promise<void> {
  const existantes = (db().prepare('SELECT COUNT(*) AS n FROM photos WHERE publication_id = ?').get(publicationId) as { n: number }).n;
  const place = Math.max(0, MAX_PHOTOS - existantes);
  const ins = db().prepare(
    'INSERT INTO photos (publication_id, fichier, largeur, hauteur, ordre) VALUES (?, ?, ?, ?, ?)',
  );
  let ordre = existantes;
  for (const f of fichiers.slice(0, place)) {
    const entree = Buffer.from(await f.arrayBuffer());
    const base = `${publicationId}-${randomBytes(6).toString('hex')}`;
    let dimensions = { largeur: 0, hauteur: 0 };
    for (const [taille, t] of Object.entries(TAILLES) as Array<[Taille, (typeof TAILLES)[Taille]]>) {
      const info = await sharp(entree, { failOn: 'error' })
        .rotate()
        .resize(t.largeur, t.hauteur, { fit: t.ajustement, withoutEnlargement: t.ajustement === 'inside' })
        .webp({ quality: taille === 'l' ? 80 : 75 })
        .toFile(join(dossierPhotos, `${base}-${taille}.webp`));
      if (taille === 'l') dimensions = { largeur: info.width, hauteur: info.height };
    }
    ins.run(publicationId, base, dimensions.largeur, dimensions.hauteur, ordre++);
  }
}

export async function supprimerPhoto(photoId: number, publicationId: number): Promise<void> {
  const photo = db()
    .prepare('SELECT fichier FROM photos WHERE id = ? AND publication_id = ?')
    .get(photoId, publicationId) as { fichier: string } | undefined;
  if (!photo) return;
  db().prepare('DELETE FROM photos WHERE id = ?').run(photoId);
  await supprimerFichiersPhoto(photo.fichier);
}

export async function supprimerFichiersPhoto(fichier: string): Promise<void> {
  await Promise.all(
    (Object.keys(TAILLES) as Taille[]).map((t) => rm(join(dossierPhotos, `${fichier}-${t}.webp`), { force: true })),
  );
}

/**
 * Enregistre l'ordre choisi pour les photos d'une publication (la première est la photo
 * principale). Les identifiants inconnus sont ignorés ; les photos absentes de la liste
 * passent après, dans leur ordre actuel. Les rangs sont renumérotés à partir de 0.
 */
export function ordonnerPhotos(publicationId: number, idsDansLOrdre: number[]): void {
  const actuelles = db()
    .prepare('SELECT id FROM photos WHERE publication_id = ? ORDER BY ordre, id')
    .all(publicationId) as Array<{ id: number }>;
  const connues = new Set(actuelles.map((p) => p.id));
  const choisies = [...new Set(idsDansLOrdre.filter((id) => connues.has(id)))];
  const reste = actuelles.map((p) => p.id).filter((id) => !choisies.includes(id));
  const maj = db().prepare('UPDATE photos SET ordre = ? WHERE id = ? AND publication_id = ?');
  [...choisies, ...reste].forEach((id, rang) => maj.run(rang, id, publicationId));
}
