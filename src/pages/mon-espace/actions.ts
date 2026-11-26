import type { APIRoute } from 'astro';
import { changerStatut, parId, supprimerPublication } from '../../lib/publications';
import { statutApresSoumission } from '../../lib/moderation';
import { definirFlash } from '../../lib/flash';

/** Actions sur ses propres publications : clôturer, remettre en ligne, supprimer. */
export const POST: APIRoute = async ({ request, locals, cookies, redirect }) => {
  const u = locals.utilisateur!;
  const form = await request.formData();
  const p = parId(Number(form.get('id')));
  if (!p || (p.utilisateur_id !== u.id && u.role !== 'admin')) {
    definirFlash(cookies, { type: 'erreur', message: 'Publication introuvable.' });
    return redirect('/mon-espace', 303);
  }

  switch (form.get('action')) {
    case 'cloturer':
      changerStatut(p.id, 'cloturee');
      definirFlash(cookies, { type: 'succes', message: `« ${p.titre} » est clôturée : elle n’apparaît plus dans les listes.` });
      break;
    case 'rouvrir': {
      const statut = statutApresSoumission(u.role === 'admin');
      changerStatut(p.id, statut);
      definirFlash(cookies, {
        type: 'succes',
        message: statut === 'publiee' ? `« ${p.titre} » est de nouveau en ligne.` : `« ${p.titre} » sera remise en ligne après validation.`,
      });
      break;
    }
    case 'supprimer':
      await supprimerPublication(p.id);
      definirFlash(cookies, { type: 'succes', message: `« ${p.titre} » a été supprimée.` });
      break;
    default:
      definirFlash(cookies, { type: 'erreur', message: 'Action inconnue.' });
  }
  return redirect('/mon-espace', 303);
};
