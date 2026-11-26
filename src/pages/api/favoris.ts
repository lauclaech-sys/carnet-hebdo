import type { APIRoute } from 'astro';
import { basculerFavori } from '../../lib/interactions';
import { parId } from '../../lib/publications';
import { retourSur } from '../../lib/auth';
import { definirFlash } from '../../lib/flash';

/** Ajoute ou retire un favori (formulaire classique ou appel fetch en JSON). */
export const POST: APIRoute = async ({ request, locals, redirect, cookies }) => {
  const json = request.headers.get('accept')?.includes('application/json');
  const form = await request.formData();
  const retour = retourSur(String(form.get('retour') ?? ''), '/mon-espace/favoris');

  if (!locals.utilisateur) {
    return json
      ? Response.json({ erreur: 'Connexion requise' }, { status: 401 })
      : redirect(`/connexion?retour=${encodeURIComponent(retour)}`);
  }
  const publication = parId(Number(form.get('publication_id')));
  if (!publication || publication.statut !== 'publiee') {
    return json ? Response.json({ erreur: 'Publication introuvable' }, { status: 404 }) : redirect(retour);
  }

  const favori = basculerFavori(locals.utilisateur.id, publication.id);
  if (json) return Response.json({ favori });
  definirFlash(cookies, {
    type: 'succes',
    message: favori ? 'Ajouté à vos favoris.' : 'Retiré de vos favoris.',
  });
  return redirect(retour, 303);
};
