import type { AstroGlobal } from 'astro';
import type { TypePublication } from './types';
import { urlPublication } from './types';
import { estPublique, parSlug, photosDe, similaires } from './publications';
import { idsFavoris } from './interactions';
import { maNote, noteAnnonceur } from './evaluations';
import { lireFlash } from './flash';
import { urlPhoto } from './photos';
import { videoDe } from './videos';
import { extrait, isoDate } from '../utils/format';

/**
 * Charge les données d'une fiche ; renvoie une Response (404 ou redirection)
 * si la publication n'est pas consultable à cette adresse.
 */
export function chargerFiche(Astro: AstroGlobal, type: TypePublication) {
  const p = parSlug(Astro.params.slug ?? '');
  const u = Astro.locals.utilisateur;
  const estAuteur = !!u && p?.utilisateur_id === u.id;
  const estAdmin = u?.role === 'admin';

  if (!p || (!estPublique(p) && !estAuteur && !estAdmin)) {
    return { reponse: new Response(null, { status: 404 }) } as const;
  }
  if (p.type !== type) return { reponse: Astro.redirect(urlPublication(p), 301) } as const;

  // Les vues sont comptées par le navigateur du visiteur (voir src/pages/api/vues.ts).

  const photos = photosDe(p.id);
  const image = photos[0] ? urlPhoto(photos[0].fichier, 'l') : undefined;
  const url = new URL(urlPublication(p), Astro.site ?? Astro.url).href;

  const absolu = (chemin: string) => new URL(chemin, Astro.site ?? Astro.url).href;
  const liste = type === 'bon_plan' ? { chemin: '/bons-plans', nom: 'Bons plans' } : { chemin: '/annonces', nom: 'Annonces' };
  // Fil d'Ariane : Accueil › Annonces › Rubrique › Catégorie › Publication.
  const ariane = [
    { nom: 'Accueil', url: absolu('/') },
    { nom: liste.nom, url: absolu(liste.chemin) },
    ...(p.rubrique_slug && p.rubrique_nom ? [{ nom: p.rubrique_nom, url: absolu(`${liste.chemin}?categorie=${p.rubrique_slug}`) }] : []),
    { nom: p.categorie_nom, url: absolu(`${liste.chemin}?categorie=${p.categorie_slug}`) },
    { nom: p.titre, url },
  ];

  const offre: Record<string, unknown> = {
    '@type': 'Offer',
    name: p.titre,
    description: extrait(p.description, 300),
    url,
    category: p.categorie_nom,
    areaServed: { '@type': 'City', name: p.ville_nom, containedInPlace: { '@type': 'Country', name: 'République du Congo' } },
    availability: p.statut === 'publiee' ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
    validFrom: isoDate(p.publie_le ?? p.cree_le),
    ...(p.prix !== null && { price: p.prix, priceCurrency: 'XAF' }),
    ...(p.date_fin && { validThrough: p.date_fin }),
    ...(p.date_limite && { validThrough: p.date_limite }),
    ...(image && { image: new URL(image, Astro.site ?? Astro.url).href }),
    ...(p.enseigne && { offeredBy: { '@type': 'Organization', name: p.enseigne } }),
  };

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@graph': [
      offre,
      {
        '@type': 'BreadcrumbList',
        itemListElement: ariane.map((e, i) => ({ '@type': 'ListItem', position: i + 1, name: e.nom, item: e.url })),
      },
    ],
  };

  return {
    publication: p,
    photos,
    video: videoDe(p.id),
    similaires: similaires(p),
    favoris: idsFavoris(u?.id),
    note: noteAnnonceur(p.utilisateur_id),
    maNote: maNote(u?.id, p.utilisateur_id),
    connecte: !!u,
    estAuteur,
    flash: lireFlash(Astro.cookies),
    image,
    jsonLd,
    description: extrait(`${p.ville_nom} — ${p.description}`),
    noindex: p.statut !== 'publiee',
  } as const;
}
