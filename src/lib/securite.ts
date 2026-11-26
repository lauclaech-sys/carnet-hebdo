/**
 * Protection contre les envois de formulaires depuis un autre site (CSRF).
 *
 * Remplace la vérification `security.checkOrigin` d'Astro, qui échoue derrière le
 * proxy de l'hébergeur (le serveur Node n'y voit pas le vrai nom de domaine).
 * Ici, l'origine du navigateur est comparée au domaine public du site et aux
 * en-têtes Host / X-Forwarded-Host transmis par le proxy.
 */
const METHODES_SURES = new Set(['GET', 'HEAD', 'OPTIONS']);

function hote(valeur: string | null | undefined): string | null {
  if (!valeur) return null;
  try {
    return new URL(valeur.includes('://') ? valeur : `http://${valeur}`).host.toLowerCase();
  } catch {
    return null;
  }
}

export function origineAutorisee(request: Request, url: URL, site: URL | undefined): boolean {
  if (METHODES_SURES.has(request.method)) return true;

  const source = hote(request.headers.get('origin')) ?? hote(request.headers.get('referer'));
  // Sans Origin ni Referer (outils, anciens navigateurs) : les cookies SameSite=Lax
  // ne sont de toute façon pas envoyés par un autre site.
  if (!source) return true;

  const autorises = new Set<string>();
  for (const v of [
    url.host,
    request.headers.get('host'),
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim(),
    site?.host,
  ]) {
    const h = hote(v);
    if (h) {
      autorises.add(h);
      autorises.add(h.startsWith('www.') ? h.slice(4) : `www.${h}`);
    }
  }
  return autorises.has(source);
}

/** La requête est-elle arrivée en HTTPS (directement ou via le proxy) ? */
export function estHttps(request: Request, url: URL): boolean {
  return url.protocol === 'https:' || request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() === 'https';
}
