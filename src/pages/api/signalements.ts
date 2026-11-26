import type { APIRoute } from 'astro';
import { signaler } from '../../lib/interactions';
import { parId } from '../../lib/publications';
import { retourSur } from '../../lib/auth';
import { definirFlash } from '../../lib/flash';
import { MOTIFS_SIGNALEMENT, type MotifSignalement } from '../../lib/types';

/** Signalement d'une publication — ouvert aux visiteurs. */
export const POST: APIRoute = async ({ request, locals, redirect, cookies }) => {
  const form = await request.formData();
  const retour = retourSur(String(form.get('retour') ?? ''), '/');
  const publication = parId(Number(form.get('publication_id')));
  const motif = String(form.get('motif') ?? '') as MotifSignalement;

  if (!publication || !(motif in MOTIFS_SIGNALEMENT)) {
    definirFlash(cookies, { type: 'erreur', message: 'Choisissez un motif pour envoyer le signalement.' });
    return redirect(retour, 303);
  }

  const commentaire = String(form.get('commentaire') ?? '').trim().slice(0, 500) || null;
  signaler(publication.id, motif, commentaire, locals.utilisateur?.id);
  definirFlash(cookies, {
    type: 'succes',
    message: 'Merci, votre signalement a été transmis à l’équipe de modération.',
  });
  return redirect(retour, 303);
};
