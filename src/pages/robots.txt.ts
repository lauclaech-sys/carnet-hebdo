import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site, url }) => {
  const base = site ?? url;
  const contenu = [
    'User-agent: *',
    'Disallow: /admin',
    'Disallow: /mon-espace',
    'Disallow: /publier',
    'Disallow: /api/',
    '',
    `Sitemap: ${new URL('/sitemap.xml', base).href}`,
    '',
  ].join('\n');
  return new Response(contenu, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
