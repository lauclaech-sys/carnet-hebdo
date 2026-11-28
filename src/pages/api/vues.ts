import type { APIRoute } from 'astro';
import { parId } from '../../lib/publications';
import { adresseVisiteur, enregistrerVue, estUnRobot } from '../../lib/vues';

/** Signal envoyé par la fiche après 2 secondes de consultation (voir FichePublication). */
export const POST: APIRoute = async ({ request, locals, clientAddress }) => {
  const ua = request.headers.get('user-agent');
  const donnees = (await request.json().catch(() => ({}))) as { id?: unknown };
  const p = parId(Number(donnees.id));

  let comptee = false;
  if (
    p &&
    p.statut === 'publiee' &&
    !estUnRobot(ua) &&
    locals.utilisateur?.id !== p.utilisateur_id &&
    locals.utilisateur?.role !== 'admin'
  ) {
    let direct: string | undefined;
    try {
      direct = clientAddress;
    } catch {
      direct = undefined;
    }
    comptee = enregistrerVue(p.id, adresseVisiteur(request, direct), ua ?? '');
  }
  return Response.json({ comptee }, { headers: { 'cache-control': 'no-store' } });
};
