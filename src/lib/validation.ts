import type { DonneesPublication } from './publications';
import type { Categorie, TypePublication, Utilisateur, Ville } from './types';
import { emailValide, normaliserTelephone, telephoneValide } from './auth';
import { aujourdhui } from '../utils/format';
import { SLUGS_DATE_LIMITE } from './dateLimite';

export type Erreurs = Record<string, string>;

/** Lit un champ texte nettoyé (chaîne vide si absent). */
export function texte(form: FormData, nom: string, max = 5000): string {
  const v = form.get(nom);
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

/** Lit un prix en FCFA (« 150 000 » accepté). */
export function entier(valeur: string): number | null | undefined {
  if (!valeur) return null;
  const propre = valeur.replace(/[\s  .]/g, '');
  if (!/^\d{1,12}$/.test(propre)) return undefined;
  return Number(propre);
}

export interface ResultatFormulaire {
  donnees: DonneesPublication | null;
  erreurs: Erreurs;
  /** Valeurs saisies, pour réafficher le formulaire. */
  valeurs: Record<string, string>;
}

export function lireFormulairePublication(form: FormData, categories: Categorie[], villes: Ville[]): ResultatFormulaire {
  const erreurs: Erreurs = {};
  const champs = [
    'type', 'nature', 'categorie', 'ville', 'quartier', 'titre', 'description', 'prix', 'prix_a_debattre', 'prix_reduit', 'prix_avant',
    'enseigne', 'avantage', 'conditions', 'lien', 'date_fin', 'date_limite', 'contact_telephone', 'contact_whatsapp', 'contact_email', 'demande_verification',
  ];
  const valeurs = Object.fromEntries(champs.map((c) => [c, texte(form, c)]));

  const type = (valeurs.type === 'bon_plan' ? 'bon_plan' : 'annonce') as TypePublication;
  const bonPlan = type === 'bon_plan';

  const categorie = categories.find((c) => String(c.id) === valeurs.categorie && (c.usage === 'tous' || c.usage === type));
  if (!categorie) erreurs.categorie = 'Choisissez une catégorie.';

  const ville = villes.find((v) => String(v.id) === valeurs.ville);
  if (!ville) erreurs.ville = 'Choisissez une ville.';

  if (valeurs.titre!.length < 5) erreurs.titre = 'Le titre doit contenir au moins 5 caractères.';
  else if (valeurs.titre!.length > 90) erreurs.titre = 'Le titre ne doit pas dépasser 90 caractères.';

  if (valeurs.description!.length < 20) erreurs.description = 'Décrivez votre publication en au moins 20 caractères.';

  const prix = entier(valeurs.prix!);
  if (prix === undefined) erreurs.prix = 'Indiquez un prix en chiffres, sans décimales (ex. 25000).';

  // Prix réduit : l'ancien prix (barré) doit être supérieur au prix actuel.
  const reduit = valeurs.prix_reduit === 'on';
  const prixAvant = reduit ? entier(valeurs.prix_avant!) : null;
  if (reduit) {
    if (prixAvant === undefined || prixAvant === null) erreurs.prix_avant = 'Indiquez le prix avant réduction, en chiffres (ex. 150000).';
    else if (prix === null || prix === undefined) erreurs.prix = 'Indiquez le prix actuel (après réduction).';
    else if (prixAvant <= prix) erreurs.prix_avant = 'Le prix avant doit être supérieur au prix actuel.';
  }

  if (bonPlan) {
    if (!valeurs.enseigne) erreurs.enseigne = "Indiquez l'enseigne ou l'auteur de l'offre.";
    if (valeurs.date_fin) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(valeurs.date_fin)) erreurs.date_fin = 'Date invalide.';
      else if (valeurs.date_fin < aujourdhui()) erreurs.date_fin = 'La date de fin ne peut pas être passée.';
    }
  }

  // Date limite de candidature : seulement pour les offres d'emploi.
  const avecDateLimite = !bonPlan && !!categorie && SLUGS_DATE_LIMITE.has(categorie.slug);
  if (avecDateLimite && valeurs.date_limite) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valeurs.date_limite)) erreurs.date_limite = 'Date invalide.';
    else if (valeurs.date_limite < aujourdhui()) erreurs.date_limite = 'La date limite ne peut pas être passée.';
  }

  if (valeurs.lien && !/^https?:\/\/[^\s]+\.[^\s]+$/.test(valeurs.lien)) {
    erreurs.lien = 'Le lien doit commencer par https:// ou http://.';
  }

  const tel = valeurs.contact_telephone!;
  const wa = valeurs.contact_whatsapp!;
  const mail = valeurs.contact_email!;
  if (tel && !telephoneValide(tel)) erreurs.contact_telephone = 'Numéro invalide (9 chiffres, ex. 06 123 45 67).';
  if (wa && !telephoneValide(wa)) erreurs.contact_whatsapp = 'Numéro invalide (9 chiffres, ex. 06 123 45 67).';
  if (mail && !emailValide(mail)) erreurs.contact_email = 'Adresse e-mail invalide.';
  if (!tel && !wa && !mail) erreurs.contact = 'Indiquez au moins un moyen de contact.';

  if (Object.keys(erreurs).length > 0) return { donnees: null, erreurs, valeurs };

  return {
    erreurs,
    valeurs,
    donnees: {
      type,
      nature: valeurs.nature === 'demande' ? 'demande' : 'offre',
      categorie_id: categorie!.id,
      ville_id: ville!.id,
      quartier: valeurs.quartier || null,
      titre: valeurs.titre!,
      description: valeurs.description!,
      prix: prix ?? null,
      prix_avant: reduit && typeof prixAvant === 'number' ? prixAvant : null,
      prix_a_debattre: valeurs.prix_a_debattre === 'on',
      enseigne: valeurs.enseigne || null,
      avantage: valeurs.avantage || null,
      conditions: valeurs.conditions || null,
      lien: valeurs.lien || null,
      date_fin: bonPlan ? valeurs.date_fin || null : null,
      date_limite: avecDateLimite ? valeurs.date_limite || null : null,
      contact_telephone: tel ? normaliserTelephone(tel) : null,
      contact_whatsapp: wa ? normaliserTelephone(wa) : null,
      contact_email: mail || null,
      demande_verification: valeurs.demande_verification === 'on',
    },
  };
}

/** Valeurs initiales du formulaire de publication à partir du profil. */
export function valeursParDefaut(u: Utilisateur, type: TypePublication): Record<string, string> {
  return {
    type,
    nature: 'offre',
    ville: u.ville_id ? String(u.ville_id) : '',
    contact_telephone: u.contact_telephone && u.telephone ? u.telephone : '',
    contact_whatsapp: u.contact_whatsapp && u.whatsapp ? u.whatsapp : '',
    contact_email: u.contact_email && u.email ? u.email : '',
  };
}
