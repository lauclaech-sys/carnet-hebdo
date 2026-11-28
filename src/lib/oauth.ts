/**
 * Connexion avec un compte Google, Facebook ou TikTok (protocole OAuth 2.0).
 *
 * Aucune dépendance : les échanges se font avec fetch. Un fournisseur n'est
 * proposé que si ses clés sont configurées (variables d'environnement) :
 *   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
 *   FACEBOOK_APP_ID / FACEBOOK_APP_SECRET
 *   TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET
 * Adresse de retour à déclarer chez chaque fournisseur :
 *   https://carnethebdo.com/auth/{google|facebook|tiktok}/callback
 */
import { createHash, randomBytes } from 'node:crypto';
import {
  FACEBOOK_APP_ID,
  FACEBOOK_APP_SECRET,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  TIKTOK_CLIENT_KEY,
  TIKTOK_CLIENT_SECRET,
} from 'astro:env/server';

export type Fournisseur = 'google' | 'facebook' | 'tiktok';

/** Cookie temporaire (10 min) qui mémorise la demande de connexion en cours. */
export const COOKIE_OAUTH = 'carnet_oauth';

export const NOMS_FOURNISSEURS: Record<Fournisseur, string> = {
  google: 'Google',
  facebook: 'Facebook',
  tiktok: 'TikTok',
};

/** Profil renvoyé par le fournisseur. */
export interface ProfilExterne {
  id: string;
  nom: string | null;
  email: string | null;
  /** L'adresse e-mail a été vérifiée par le fournisseur. */
  emailVerifie: boolean;
}

const CLES: Record<Fournisseur, { id?: string; secret?: string }> = {
  google: { id: GOOGLE_CLIENT_ID, secret: GOOGLE_CLIENT_SECRET },
  facebook: { id: FACEBOOK_APP_ID, secret: FACEBOOK_APP_SECRET },
  tiktok: { id: TIKTOK_CLIENT_KEY, secret: TIKTOK_CLIENT_SECRET },
};

export function estFournisseur(valeur: string | undefined): valeur is Fournisseur {
  return valeur === 'google' || valeur === 'facebook' || valeur === 'tiktok';
}

/** Fournisseurs dont les clés sont configurées, dans l'ordre d'affichage. */
export function fournisseursActifs(): Fournisseur[] {
  return (['google', 'facebook', 'tiktok'] as const).filter((f) => CLES[f].id && CLES[f].secret);
}

/** Adresse de retour après authentification chez le fournisseur. */
export function adresseRetour(f: Fournisseur, url: URL, site: URL | undefined): string {
  const base = import.meta.env.DEV || !site ? url.origin : site.origin;
  return `${base}/auth/${f}/callback`;
}

export const nouveauJeton = () => randomBytes(32).toString('base64url');
const defiPkce = (verificateur: string) => createHash('sha256').update(verificateur).digest('base64url');

/** Adresse de la page d'autorisation du fournisseur. */
export function urlAutorisation(f: Fournisseur, redirectUri: string, etat: string, verificateur: string): string {
  const id = CLES[f].id!;
  let u: URL;
  if (f === 'google') {
    u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    u.search = new URLSearchParams({
      client_id: id,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state: etat,
      code_challenge: defiPkce(verificateur),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
  } else if (f === 'facebook') {
    u = new URL('https://www.facebook.com/dialog/oauth');
    u.search = new URLSearchParams({
      client_id: id,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'public_profile,email',
      state: etat,
    }).toString();
  } else {
    u = new URL('https://www.tiktok.com/v2/auth/authorize/');
    u.search = new URLSearchParams({
      client_key: id,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'user.info.basic',
      state: etat,
    }).toString();
  }
  return u.href;
}

async function json(reponse: Response): Promise<Record<string, unknown>> {
  const corps = (await reponse.json().catch(() => ({}))) as Record<string, unknown>;
  if (!reponse.ok) throw new Error(`Réponse ${reponse.status} du fournisseur : ${JSON.stringify(corps).slice(0, 300)}`);
  return corps;
}

/** Échange le code reçu contre le profil de l'utilisateur. */
export async function recupererProfil(
  f: Fournisseur,
  code: string,
  redirectUri: string,
  verificateur: string,
): Promise<ProfilExterne> {
  const { id, secret } = CLES[f] as { id: string; secret: string };

  if (f === 'google') {
    const jeton = await json(
      await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: id,
          client_secret: secret,
          code,
          code_verifier: verificateur,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }),
      }),
    );
    const p = await json(
      await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { authorization: `Bearer ${String(jeton.access_token)}` },
      }),
    );
    return {
      id: String(p.sub),
      nom: typeof p.name === 'string' ? p.name : null,
      email: typeof p.email === 'string' ? p.email : null,
      emailVerifie: p.email_verified === true,
    };
  }

  if (f === 'facebook') {
    const u = new URL('https://graph.facebook.com/oauth/access_token');
    u.search = new URLSearchParams({ client_id: id, client_secret: secret, code, redirect_uri: redirectUri }).toString();
    const jeton = await json(await fetch(u));
    const moi = new URL('https://graph.facebook.com/me');
    moi.search = new URLSearchParams({ fields: 'id,name,email', access_token: String(jeton.access_token) }).toString();
    const p = await json(await fetch(moi));
    // Facebook ne renvoie l'adresse e-mail que si elle a été confirmée.
    return {
      id: String(p.id),
      nom: typeof p.name === 'string' ? p.name : null,
      email: typeof p.email === 'string' ? p.email : null,
      emailVerifie: typeof p.email === 'string',
    };
  }

  // TikTok : pas d'adresse e-mail disponible, seulement un identifiant et un nom d'affichage.
  const jeton = await json(
    await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: id,
        client_secret: secret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    }),
  );
  const p = await json(
    await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', {
      headers: { authorization: `Bearer ${String(jeton.access_token)}` },
    }),
  );
  const user = ((p.data as Record<string, unknown> | undefined)?.user ?? {}) as Record<string, unknown>;
  return {
    id: String(user.open_id ?? jeton.open_id),
    nom: typeof user.display_name === 'string' ? user.display_name : null,
    email: null,
    emailVerifie: false,
  };
}
