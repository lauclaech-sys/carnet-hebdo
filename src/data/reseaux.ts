/**
 * Pages officielles de Carnet Hebdo sur les réseaux sociaux (« Suivez-nous »).
 * Renseigner l'adresse complète de chaque page ; une page laissée vide n'est pas affichée.
 */
export const PAGES_RESEAUX = {
  facebook: '', // ex. https://www.facebook.com/carnethebdo
  instagram: '', // ex. https://www.instagram.com/carnethebdo
  tiktok: '', // ex. https://www.tiktok.com/@carnethebdo
  linkedin: '', // ex. https://www.linkedin.com/company/carnethebdo
} as const;

export const NOMS_RESEAUX = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  whatsapp: 'WhatsApp',
} as const;

export type ReseauSuivi = keyof typeof PAGES_RESEAUX;

/** Pages renseignées, dans l'ordre d'affichage. */
export function pagesReseaux(): Array<{ reseau: ReseauSuivi; url: string }> {
  return (Object.entries(PAGES_RESEAUX) as Array<[ReseauSuivi, string]>)
    .filter(([, url]) => url.trim() !== '')
    .map(([reseau, url]) => ({ reseau, url }));
}
