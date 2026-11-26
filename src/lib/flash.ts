import type { AstroCookies } from 'astro';

/** Message de confirmation affiché une seule fois après une redirection. */
export interface Flash {
  type: 'succes' | 'erreur' | 'info';
  message: string;
}

const COOKIE = 'carnet_flash';

export function definirFlash(cookies: AstroCookies, flash: Flash): void {
  cookies.set(COOKIE, JSON.stringify(flash), { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 });
}

export function lireFlash(cookies: AstroCookies): Flash | null {
  const brut = cookies.get(COOKIE)?.value;
  if (!brut) return null;
  cookies.delete(COOKIE, { path: '/' });
  try {
    const f = JSON.parse(brut) as Flash;
    return typeof f.message === 'string' ? f : null;
  } catch {
    return null;
  }
}
