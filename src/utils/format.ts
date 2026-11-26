/** Fuseau horaire du Congo-Brazzaville (WAT, UTC+1). */
export const FUSEAU = 'Africa/Brazzaville';

const formatPrixFcfa = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

/** Formate un prix entier en FCFA : « 150 000 FCFA ». */
export function formatPrix(prix: number | null | undefined): string {
  if (prix === null || prix === undefined) return '';
  if (prix === 0) return 'Gratuit';
  // Intl utilise une espace fine insécable comme séparateur de milliers.
  return `${formatPrixFcfa.format(prix)} FCFA`;
}

/** Convertit une date SQLite (« AAAA-MM-JJ HH:MM:SS », UTC) ou « AAAA-MM-JJ » en Date. */
export function versDate(valeur: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return new Date(`${valeur}T23:59:59+01:00`);
  return new Date(valeur.replace(' ', 'T') + 'Z');
}

const formatJour = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric', timeZone: FUSEAU });
const formatJourCourt = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', timeZone: FUSEAU });

/** « 26 novembre 2026 » */
export function formatDate(valeur: string): string {
  return formatJour.format(versDate(valeur));
}

/** « Aujourd'hui », « Hier », « Il y a 3 jours » ou « 12 nov. » */
export function formatDateRelative(valeur: string, maintenant = new Date()): string {
  const date = versDate(valeur);
  const jour = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSEAU }).format(d);
  const ecart = Math.round((Date.parse(jour(maintenant)) - Date.parse(jour(date))) / 86_400_000);
  if (ecart <= 0) return "Aujourd'hui";
  if (ecart === 1) return 'Hier';
  if (ecart < 7) return `Il y a ${ecart} jours`;
  return formatJourCourt.format(date);
}

/** Valeur ISO pour l'attribut datetime de <time>. */
export function isoDate(valeur: string): string {
  return versDate(valeur).toISOString();
}

/** Date du jour au Congo, au format AAAA-MM-JJ. */
export function aujourdhui(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSEAU }).format(new Date());
}

/** Une date de fin (AAAA-MM-JJ) est-elle dépassée ? */
export function estExpiree(dateFin: string | null | undefined): boolean {
  return !!dateFin && dateFin < aujourdhui();
}

/** Transforme un texte en slug d'URL sans accents : « Vélo d'occasion » → « velo-d-occasion ». */
export function slugifier(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/g, '');
}

/** Coupe un texte proprement pour une meta description. */
export function extrait(texte: string, longueur = 155): string {
  const propre = texte.replace(/\s+/g, ' ').trim();
  if (propre.length <= longueur) return propre;
  return propre.slice(0, longueur).replace(/\s+\S*$/, '') + '…';
}

/** Lien WhatsApp à partir d'un numéro congolais. */
export function lienWhatsapp(numero: string, message?: string): string {
  let chiffres = numero.replace(/\D/g, '');
  if (!chiffres.startsWith('242')) chiffres = '242' + chiffres;
  const texte = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${chiffres}${texte}`;
}

/** Lien tel: */
export function lienTelephone(numero: string): string {
  const chiffres = numero.replace(/[^\d+]/g, '');
  return `tel:${chiffres.startsWith('+') ? chiffres : '+242' + chiffres}`;
}
