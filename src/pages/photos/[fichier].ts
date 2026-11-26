import type { APIRoute } from 'astro';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { dossierPhotos } from '../../lib/db';

/** Sert les photos optimisées stockées hors du dossier public. */
export const GET: APIRoute = async ({ params }) => {
  const fichier = params.fichier ?? '';
  if (!/^\d+-[a-f0-9]{12}-[lms]\.webp$/.test(fichier)) return new Response(null, { status: 404 });
  try {
    const contenu = await readFile(join(dossierPhotos, fichier));
    return new Response(new Uint8Array(contenu), {
      headers: {
        'content-type': 'image/webp',
        // Nom de fichier unique : mise en cache longue durée.
        'cache-control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
};
