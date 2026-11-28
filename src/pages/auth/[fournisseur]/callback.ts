import type { APIRoute } from 'astro';
import { adresseRetour, COOKIE_OAUTH, estFournisseur, fournisseursActifs, NOMS_FOURNISSEURS, recupererProfil } from '../../../lib/oauth';
import {
  COOKIE_INSCRIPTION,
  ouvrirInscriptionExterne,
  relierCompteExterne,
  utilisateurDuCompteExterne,
  utilisateurParEmail,
} from '../../../lib/comptesExternes';
import { ouvrirSession, retourSur } from '../../../lib/auth';
import { definirFlash } from '../../../lib/flash';
import { estHttps } from '../../../lib/securite';

/** Retour de Google, Facebook ou TikTok après la connexion. */
export const GET: APIRoute = async ({ params, url, site, cookies, redirect, request, locals }) => {
  const f = params.fournisseur;
  if (!estFournisseur(f) || !fournisseursActifs().includes(f)) return new Response(null, { status: 404 });
  const nom = NOMS_FOURNISSEURS[f];
  const https = estHttps(request, url);

  let demande: { f: string; etat: string; verificateur: string; retour: string } | null = null;
  try {
    demande = JSON.parse(cookies.get(COOKIE_OAUTH)?.value ?? 'null');
  } catch {
    demande = null;
  }
  cookies.delete(COOKIE_OAUTH, { path: '/auth' });

  const echec = (message: string) => {
    definirFlash(cookies, { type: 'erreur', message });
    return redirect('/connexion', 303);
  };

  if (url.searchParams.has('error')) return echec(`Connexion avec ${nom} annulée.`);
  const code = url.searchParams.get('code');
  if (!demande || demande.f !== f || !code || url.searchParams.get('state') !== demande.etat) {
    return echec(`La connexion avec ${nom} a expiré. Veuillez réessayer.`);
  }
  const retour = retourSur(demande.retour);

  let profil;
  try {
    profil = await recupererProfil(f, code, adresseRetour(f, url, site), demande.verificateur);
  } catch (erreur) {
    console.error(`[oauth ${f}]`, erreur);
    return echec(`La connexion avec ${nom} n’a pas abouti. Veuillez réessayer.`);
  }

  // 1. Membre déjà connecté : on relie ce compte externe à son compte Carnet Hebdo.
  if (locals.utilisateur) {
    const existant = utilisateurDuCompteExterne(f, profil.id);
    if (existant && existant.id !== locals.utilisateur.id) {
      definirFlash(cookies, { type: 'erreur', message: `Ce compte ${nom} est déjà relié à un autre compte Carnet Hebdo.` });
    } else {
      relierCompteExterne(f, profil.id, locals.utilisateur.id);
      definirFlash(cookies, { type: 'succes', message: `Votre compte ${nom} est relié : vous pourrez l’utiliser pour vous connecter.` });
    }
    return redirect('/mon-espace/profil', 303);
  }

  // 2. Compte externe déjà connu, ou adresse e-mail vérifiée d'un compte existant.
  let utilisateur = utilisateurDuCompteExterne(f, profil.id);
  if (!utilisateur && profil.email && profil.emailVerifie) {
    utilisateur = utilisateurParEmail(profil.email);
    if (utilisateur) relierCompteExterne(f, profil.id, utilisateur.id);
  }
  if (utilisateur) {
    if (utilisateur.suspendu) return echec('Ce compte est suspendu. Contactez l’équipe de Carnet Hebdo.');
    ouvrirSession(cookies, utilisateur.id, https);
    definirFlash(cookies, { type: 'succes', message: `Bonjour ${utilisateur.nom_affiche}, vous êtes connecté avec ${nom}.` });
    return redirect(retour, 303);
  }

  // 3. Nouveau visiteur : il termine son inscription (ville, et contact si besoin).
  const jeton = ouvrirInscriptionExterne(f, profil, retour);
  cookies.set(COOKIE_INSCRIPTION, jeton, { path: '/', httpOnly: true, sameSite: 'lax', secure: https, maxAge: 900 });
  return redirect('/inscription/finaliser', 303);
};
