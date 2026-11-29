import type { APIRoute } from 'astro';
import { db } from '../lib/db';
import { aujourdhui } from '../utils/format';

/**
 * Plan du site dynamique : pages fixes, publications en ligne et pages d'atterrissage
 * par catégorie et par ville (seulement celles qui contiennent au moins une publication).
 */
export const GET: APIRoute = ({ site, url }) => {
  const base = site ?? url;
  const fixes = [
    '/', '/annonces', '/bons-plans', '/nouveautes', '/comment-ca-marche', '/qui-sommes-nous', '/nos-engagements',
    '/nous-joindre', '/plan-du-site', '/conditions-utilisation', '/conditions-generales-de-vente',
    '/referencement-et-classement', '/confidentialite',
  ];
  const publications = db()
    .prepare(
      `SELECT p.slug, p.type, p.modifie_le, c.slug AS categorie, cp.slug AS rubrique, v.slug AS ville
       FROM publications p
       JOIN categories c ON c.id = p.categorie_id
       LEFT JOIN categories cp ON cp.id = c.parent_id
       JOIN villes v ON v.id = p.ville_id
       WHERE p.statut = 'publiee' AND (p.date_fin IS NULL OR p.date_fin >= ?)
       ORDER BY p.publie_le DESC LIMIT 5000`,
    )
    .all(aujourdhui()) as Array<{
    slug: string;
    type: string;
    modifie_le: string;
    categorie: string;
    rubrique: string | null;
    ville: string;
  }>;

  // Pages d'atterrissage : /annonces?categorie=…, ?ville=…, ?categorie=…&ville=… (même forme que l'URL canonique).
  const atterrissages = new Map<string, string>();
  for (const p of publications) {
    const liste = p.type === 'bon_plan' ? '/bons-plans' : '/annonces';
    const date = p.modifie_le.slice(0, 10);
    const ajouter = (categorie?: string | null, ville?: string) => {
      const params = new URLSearchParams();
      if (categorie) params.set('categorie', categorie);
      if (ville) params.set('ville', ville);
      const chemin = `${liste}?${params}`;
      if ((atterrissages.get(chemin) ?? '') < date) atterrissages.set(chemin, date);
    };
    ajouter(undefined, p.ville);
    for (const categorie of [p.categorie, p.rubrique]) {
      if (!categorie) continue;
      ajouter(categorie);
      ajouter(categorie, p.ville);
    }
  }

  const echapper = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const entree = (chemin: string, lastmod?: string) =>
    `<url><loc>${echapper(new URL(chemin, base).href)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`;
  const urls = [
    ...fixes.map((chemin) => entree(chemin)),
    ...[...atterrissages].map(([chemin, date]) => entree(chemin, date)),
    ...publications.map((p) => entree(`${p.type === 'bon_plan' ? '/bons-plans' : '/annonces'}/${p.slug}`, p.modifie_le.slice(0, 10))),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
};
