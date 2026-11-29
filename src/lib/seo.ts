import type { TypePublication } from './types';
import { categorieParSlug, villeParSlug } from './referentiel';
import { rechercher } from './publications';

/**
 * Référencement des pages de liste (annonces, bons plans).
 *
 * Une liste filtrée par catégorie et/ou ville (« Voitures à Brazzaville ») est une
 * vraie page d'atterrissage pour Google : URL canonique propre (catégorie + ville
 * seulement), titre et description dédiés. Les recherches libres, tris, prix et
 * pages suivantes renvoient vers cette URL propre ; une liste vide n'est pas indexée.
 */
export function seoListe(url: URL, type: TypePublication) {
  const bonPlan = type === 'bon_plan';
  const base = bonPlan ? '/bons-plans' : '/annonces';
  const categorie = categorieParSlug(url.searchParams.get('categorie') ?? '');
  const ville = villeParSlug(url.searchParams.get('ville') ?? '');

  const titre = [bonPlan ? 'Bons plans' : 'Annonces', categorie?.nom, ville ? `à ${ville.nom}` : 'au Congo-Brazzaville']
    .filter(Boolean)
    .join(' ');

  const propre = new URLSearchParams();
  if (categorie) propre.set('categorie', categorie.slug);
  if (ville) propre.set('ville', ville.slug);
  const canonique = propre.size ? `${base}?${propre}` : base;

  const total = rechercher({ type, categorie: categorie?.slug, ville: ville?.slug, parPage: 1 }).total;
  const rechercheLibre = !!url.searchParams.get('q')?.trim();

  const exemples = categorie?.description ? `${categorie.description.replace(/…$/, '')}. ` : '';
  const lieu = ville ? `à ${ville.nom}` : 'à Brazzaville, Pointe-Noire et partout au Congo';
  const nombre = total > 0 ? `${total} ${bonPlan ? `offre${total > 1 ? 's' : ''}` : `annonce${total > 1 ? 's' : ''}`} en ligne. ` : '';
  const debut = `${exemples}${nombre}`;
  const fin = bonPlan
    ? `promotions, réductions et offres du moment ${lieu} sur Carnet Hebdo.`
    : `achetez, vendez, louez ${lieu} avec les petites annonces de Carnet Hebdo.`;
  // Minuscule juste après « : », majuscule après un point.
  const description = `${titre} : ${debut}${debut ? fin.charAt(0).toUpperCase() + fin.slice(1) : fin}`;

  return {
    titre,
    description: description.length > 300 ? `${description.slice(0, 297)}…` : description,
    canonique,
    // Liste filtrée sans résultat ou recherche libre : pas d'indexation (contenu vide ou dupliqué).
    noindex: (propre.size > 0 && total === 0) || rechercheLibre,
  };
}
