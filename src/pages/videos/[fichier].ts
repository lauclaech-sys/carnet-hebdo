import type { APIRoute } from 'astro';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { dossierVideos } from '../../lib/db';

const TYPES: Record<string, string> = { mp4: 'video/mp4', mov: 'video/quicktime' };

/**
 * Sert les vidéos des publications, avec prise en charge des requêtes partielles
 * (en-tête Range) : indispensable pour la lecture sur iPhone et l'avance rapide.
 */
export const GET: APIRoute = async ({ params, request }) => {
  const fichier = params.fichier ?? '';
  const m = /^\d+-[a-f0-9]{12}\.(mp4|mov)$/.exec(fichier);
  if (!m) return new Response(null, { status: 404 });
  const chemin = join(dossierVideos, fichier);

  let taille: number;
  try {
    taille = (await stat(chemin)).size;
  } catch {
    return new Response(null, { status: 404 });
  }

  const entetes: Record<string, string> = {
    'content-type': TYPES[m[1]!]!,
    'accept-ranges': 'bytes',
    // Nom de fichier unique : mise en cache longue durée.
    'cache-control': 'public, max-age=31536000, immutable',
  };

  const plage = request.headers.get('range');
  const r = plage ? /^bytes=(\d*)-(\d*)$/.exec(plage.trim()) : null;
  if (r && (r[1] || r[2])) {
    let debut: number;
    let fin: number;
    if (r[1]) {
      debut = Number(r[1]);
      fin = r[2] ? Math.min(Number(r[2]), taille - 1) : taille - 1;
    } else {
      // « bytes=-N » : les N derniers octets
      debut = Math.max(0, taille - Number(r[2]));
      fin = taille - 1;
    }
    if (debut >= taille || debut > fin) {
      return new Response(null, { status: 416, headers: { 'content-range': `bytes */${taille}` } });
    }
    const flux = Readable.toWeb(createReadStream(chemin, { start: debut, end: fin })) as ReadableStream;
    return new Response(flux, {
      status: 206,
      headers: { ...entetes, 'content-range': `bytes ${debut}-${fin}/${taille}`, 'content-length': String(fin - debut + 1) },
    });
  }

  const flux = Readable.toWeb(createReadStream(chemin)) as ReadableStream;
  return new Response(flux, { headers: { ...entetes, 'content-length': String(taille) } });
};
