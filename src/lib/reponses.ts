import type { AstroGlobal } from 'astro';

/** En-tête envoyé par l'envoi progressif (avec barre de progression) du formulaire de publication. */
export const ENTETE_ENVOI_PROGRESSIF = 'x-envoi-progressif';

/**
 * Redirige après un envoi de formulaire. Pour l'envoi progressif (XMLHttpRequest),
 * on renvoie l'adresse dans un en-tête : le navigateur s'y rend lui-même, ce qui
 * préserve le message de confirmation affiché sur la page suivante.
 */
export function redirigerApresEnvoi(Astro: AstroGlobal, url: string): Response {
  if (Astro.request.headers.get(ENTETE_ENVOI_PROGRESSIF) === '1') {
    return new Response(null, { status: 200, headers: { 'x-redirection': url } });
  }
  return Astro.redirect(url, 303);
}

/** Récupère les fichiers non vides d'un champ de type file. */
export function fichiersEnvoyes(form: FormData, nom: string): File[] {
  return form.getAll(nom).filter((f): f is File => f instanceof File && f.size > 0);
}
