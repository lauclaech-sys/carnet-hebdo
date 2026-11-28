import type { APIRoute } from 'astro';
import { db } from '../lib/db';
import { aujourdhui } from '../utils/format';

/** Plan du site dynamique : pages fixes + publications en ligne. */
export const GET: APIRoute = ({ site, url }) => {
  const base = site ?? url;
  const fixes = [
    '/', '/annonces', '/bons-plans', '/nouveautes', '/comment-ca-marche', '/qui-sommes-nous', '/nos-engagements',
    '/nous-joindre', '/plan-du-site', '/conditions-utilisation', '/conditions-generales-de-vente',
    '/referencement-et-classement', '/confidentialite',
  ];
  const publications = db()
    .prepare(
      `SELECT slug, type, modifie_le FROM publications
       WHERE statut = 'publiee' AND (date_fin IS NULL OR date_fin >= ?) ORDER BY publie_le DESC LIMIT 5000`,
    )
    .all(aujourdhui()) as Array<{ slug: string; type: string; modifie_le: string }>;

  const echapper = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const urls = [
    ...fixes.map((chemin) => `<url><loc>${echapper(new URL(chemin, base).href)}</loc></url>`),
    ...publications.map((p) => {
      const chemin = `${p.type === 'bon_plan' ? '/bons-plans' : '/annonces'}/${p.slug}`;
      return `<url><loc>${echapper(new URL(chemin, base).href)}</loc><lastmod>${p.modifie_le.slice(0, 10)}</lastmod></url>`;
    }),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
