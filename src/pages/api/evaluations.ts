import type { APIRoute } from 'astro';
import { parId } from '../../lib/publications';
import { retourSur } from '../../lib/auth';
import { definirFlash } from '../../lib/flash';
import { noter } from '../../lib/evaluations';

/** Note (1 à 5 étoiles) donnée à l'annonceur d'une publication — membres connectés. */
export const POST: APIRoute = async ({ request, locals, redirect, cookies }) => {
  const form = await request.formData();
  const retour = retourSur(String(form.get('retour') ?? ''), '/');

  if (!locals.utilisateur) return redirect(`/connexion?retour=${encodeURIComponent(retour)}`);

  const publication = parId(Number(form.get('publication_id')));
  const note = Number(form.get('note'));
  if (!publication || publication.statut !== 'publiee') return redirect(retour, 303);

  if (publication.utilisateur_id === locals.utilisateur.id) {
    definirFlash(cookies, { type: 'erreur', message: 'Vous ne pouvez pas vous évaluer vous-même.' });
    return redirect(retour, 303);
  }
  if (!Number.isInteger(note) || note < 1 || note > 5) {
    definirFlash(cookies, { type: 'erreur', message: 'Choisissez une note de 1 à 5 étoiles.' });
    return redirect(retour, 303);
  }

  noter(locals.utilisateur.id, publication.utilisateur_id, note);
  definirFlash(cookies, {
    type: 'succes',
    message: `Merci ! Votre note de ${note} étoile${note > 1 ? 's' : ''} a été enregistrée.`,
  });
  return redirect(`${retour}#titre-annonceur`, 303);
};
