import type { APIRoute } from 'astro';
import { adresseRetour, COOKIE_OAUTH, estFournisseur, fournisseursActifs, nouveauJeton, urlAutorisation } from '../../../lib/oauth';
import { retourSur } from '../../../lib/auth';
import { estHttps } from '../../../lib/securite';


/** Départ vers la page de connexion de Google, Facebook ou TikTok. */
export const GET: APIRoute = ({ params, url, site, cookies, redirect, request }) => {
  const f = params.fournisseur;
  if (!estFournisseur(f) || !fournisseursActifs().includes(f)) return new Response(null, { status: 404 });

  const etat = nouveauJeton();
  const verificateur = nouveauJeton();
  const retour = retourSur(url.searchParams.get('retour'));
  // Cookie court, lu au retour pour vérifier que la réponse correspond bien à cette demande.
  cookies.set(COOKIE_OAUTH, JSON.stringify({ f, etat, verificateur, retour }), {
    path: '/auth',
    httpOnly: true,
    sameSite: 'lax',
    secure: estHttps(request, url),
    maxAge: 600,
  });
  return redirect(urlAutorisation(f, adresseRetour(f, url, site), etat, verificateur), 302);
};
