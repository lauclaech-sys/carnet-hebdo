/**
 * Vidéo courte jointe à une publication (une seule par publication).
 *
 * L'hébergement ne dispose pas d'outil de conversion vidéo : le fichier est conservé
 * tel qu'envoyé. On accepte les formats des téléphones (MP4 et MOV d'iPhone), et on
 * vérifie la durée en lisant directement l'en-tête du fichier (boîte « mvhd »).
 */
import { randomBytes } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { db, dossierVideos } from './db';

export const DUREE_MIN_VIDEO = 15; // secondes
export const DUREE_MAX_VIDEO = 30; // secondes
/** Petite tolérance : un téléphone affiche « 0:30 » pour 30,4 s. */
const TOLERANCE = 0.9;
export const TAILLE_MAX_VIDEO = 60 * 1024 * 1024; // 60 Mo
export const TYPES_VIDEO: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov' };

export interface Video {
  id: number;
  publication_id: number;
  fichier: string;
  type_mime: string;
  duree: number;
  taille: number;
}

export function urlVideo(fichier: string): string {
  return `/videos/${fichier}`;
}

export function videoDe(publicationId: number): Video | undefined {
  return db().prepare('SELECT * FROM videos WHERE publication_id = ?').get(publicationId) as Video | undefined;
}

/**
 * Durée d'un fichier MP4 ou MOV, lue dans la boîte « moov/mvhd ».
 * Renvoie null si le fichier n'est pas un conteneur MP4/MOV lisible.
 */
export function dureeMp4(buf: Buffer): number | null {
  const lireBoites = (debut: number, fin: number, cible: string): { debut: number; fin: number } | null => {
    let pos = debut;
    while (pos + 8 <= fin) {
      let taille = buf.readUInt32BE(pos);
      const type = buf.toString('latin1', pos + 4, pos + 8);
      let entete = 8;
      if (taille === 1) {
        if (pos + 16 > fin) return null;
        taille = Number(buf.readBigUInt64BE(pos + 8));
        entete = 16;
      } else if (taille === 0) {
        taille = fin - pos;
      }
      if (taille < entete || pos + taille > fin) return null;
      if (type === cible) return { debut: pos + entete, fin: pos + taille };
      pos += taille;
    }
    return null;
  };

  if (buf.length < 16 || buf.toString('latin1', 4, 8) !== 'ftyp') return null;
  const moov = lireBoites(0, buf.length, 'moov');
  if (!moov) return null;
  const mvhd = lireBoites(moov.debut, moov.fin, 'mvhd');
  if (!mvhd) return null;
  const version = buf.readUInt8(mvhd.debut);
  let echelle: number;
  let duree: number;
  if (version === 1) {
    echelle = buf.readUInt32BE(mvhd.debut + 4 + 16);
    duree = Number(buf.readBigUInt64BE(mvhd.debut + 4 + 20));
  } else {
    echelle = buf.readUInt32BE(mvhd.debut + 4 + 8);
    duree = buf.readUInt32BE(mvhd.debut + 4 + 12);
  }
  if (!echelle) return null;
  return duree / echelle;
}

/** Contrôle une vidéo envoyée ; renvoie la durée ou un message d'erreur. */
export async function verifierVideo(f: File): Promise<{ duree: number; contenu: Buffer } | { erreur: string }> {
  if (!TYPES_VIDEO[f.type]) return { erreur: 'La vidéo doit être au format MP4 ou MOV (vidéo de téléphone).' };
  if (f.size > TAILLE_MAX_VIDEO) {
    return { erreur: 'La vidéo dépasse 60 Mo. Filmez en qualité HD (720p ou 1080p) plutôt qu’en 4K.' };
  }
  const contenu = Buffer.from(await f.arrayBuffer());
  const duree = dureeMp4(contenu);
  if (duree === null) return { erreur: 'Impossible de lire cette vidéo. Essayez avec une vidéo filmée par votre téléphone (MP4 ou MOV).' };
  if (duree < DUREE_MIN_VIDEO - TOLERANCE) {
    return { erreur: `La vidéo dure ${Math.round(duree)} s : elle doit durer entre ${DUREE_MIN_VIDEO} et ${DUREE_MAX_VIDEO} secondes.` };
  }
  if (duree > DUREE_MAX_VIDEO + TOLERANCE) {
    return { erreur: `La vidéo dure ${Math.round(duree)} s : elle ne doit pas dépasser ${DUREE_MAX_VIDEO} secondes.` };
  }
  return { duree, contenu };
}

/** Enregistre (ou remplace) la vidéo d'une publication. */
export async function enregistrerVideo(publicationId: number, f: File, duree: number, contenu: Buffer): Promise<void> {
  const fichier = `${publicationId}-${randomBytes(6).toString('hex')}.${TYPES_VIDEO[f.type]}`;
  await writeFile(join(dossierVideos, fichier), contenu);
  const ancienne = videoDe(publicationId);
  db()
    .prepare(
      `INSERT INTO videos (publication_id, fichier, type_mime, duree, taille) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(publication_id) DO UPDATE SET fichier = excluded.fichier, type_mime = excluded.type_mime,
         duree = excluded.duree, taille = excluded.taille, cree_le = datetime('now')`,
    )
    .run(publicationId, fichier, f.type, duree, contenu.length);
  if (ancienne) await rm(join(dossierVideos, ancienne.fichier), { force: true });
}

export async function supprimerVideo(publicationId: number): Promise<void> {
  const v = videoDe(publicationId);
  if (!v) return;
  db().prepare('DELETE FROM videos WHERE id = ?').run(v.id);
  await rm(join(dossierVideos, v.fichier), { force: true });
}
