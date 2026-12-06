import { defineMiddleware } from 'astro:middleware';
import { basePrete } from './lib/db';
import { COOKIE_SESSION, purgerSessions, utilisateurDeSession } from './lib/auth';
import { cloturerOffresEchues } from './lib/dateLimite';
import { origineAutorisee } from './lib/securite';

/** Pages réservées aux membres connectés. */
const PRIVEES = ['/publier', '/mon-espace'];
let dernierepurge = 0;

export const onRequest = defineMiddleware(async (ctx, next) => {
  // Une seule adresse pour Google : www.carnethebdo.com → carnethebdo.com (redirection permanente).
  const hoteDemande = (ctx.request.headers.get('x-forwarded-host')?.split(',')[0] ?? ctx.request.headers.get('host') ?? ctx.url.host)
    .trim()
    .toLowerCase();
  if (ctx.site && hoteDemande === `www.${ctx.site.host}` && (ctx.request.method === 'GET' || ctx.request.method === 'HEAD')) {
    return new Response(null, {
      status: 301,
      headers: { location: new URL(ctx.url.pathname + ctx.url.search, ctx.site).href },
    });
  }

  if (!origineAutorisee(ctx.request, ctx.url, ctx.site)) {
    // Trace pour le diagnostic (aucune donnée personnelle : seulement le chemin et les hôtes en jeu).
    const h = ctx.request.headers;
    console.warn(
      `[403 origine] ${ctx.request.method} ${ctx.url.pathname} origin=${h.get('origin') ?? '-'} referer-host=${(() => {
        try {
          return new URL(h.get('referer') ?? '').host;
        } catch {
          return '-';
        }
      })()} host=${h.get('host') ?? '-'} x-forwarded-host=${h.get('x-forwarded-host') ?? '-'}`,
    );
    return new Response('Envoi de formulaire refusé : origine non autorisée.', {
      status: 403,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  // Les photos et fichiers statiques n'ont pas besoin de la session.
  if (ctx.url.pathname.startsWith('/_') || ctx.url.pathname.startsWith('/photos/') || ctx.url.pathname.startsWith('/videos/')) {
    return next();
  }

  await basePrete();
  ctx.locals.utilisateur = utilisateurDeSession(ctx.cookies.get(COOKIE_SESSION)?.value);

  if (Date.now() - dernierepurge > 3_600_000) {
    dernierepurge = Date.now();
    purgerSessions();
    // Retrait des offres d'emploi dont la date limite est dépassée depuis 2 jours.
    const n = cloturerOffresEchues();
    if (n > 0) console.info(`[date limite] ${n} offre(s) d'emploi clôturée(s) automatiquement.`);
  }

  const chemin = ctx.url.pathname;
  const estPrivee = PRIVEES.some((p) => chemin === p || chemin.startsWith(p + '/'));
  const estAdmin = chemin === '/admin' || chemin.startsWith('/admin/');

  if ((estPrivee || estAdmin) && !ctx.locals.utilisateur) {
    const retour = encodeURIComponent(chemin + ctx.url.search);
    return ctx.redirect(`/connexion?retour=${retour}`);
  }
  if (estAdmin && ctx.locals.utilisateur?.role !== 'admin') {
    return new Response('Accès réservé aux administrateurs.', {
      status: 403,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const reponse = await next();
  // Les pages personnalisées ne doivent pas être mises en cache par un intermédiaire.
  if (ctx.locals.utilisateur) reponse.headers.set('cache-control', 'private, no-store');
  return reponse;
});
