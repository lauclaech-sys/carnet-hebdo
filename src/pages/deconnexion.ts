import type { APIRoute } from 'astro';
import { fermerSession } from '../lib/auth';
import { definirFlash } from '../lib/flash';

/** Déconnexion (POST uniquement, pour éviter une déconnexion par simple lien). */
export const POST: APIRoute = ({ cookies, redirect }) => {
  fermerSession(cookies);
  definirFlash(cookies, { type: 'info', message: 'Vous êtes déconnecté. À bientôt sur Carnet Hebdo !' });
  return redirect('/', 303);
};
