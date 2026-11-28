// @ts-check
import { defineConfig, envField } from 'astro/config';
import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  // URL publique du site (balises canoniques, Open Graph, sitemap).
  // Peut être remplacée via la variable d'environnement SITE_URL (au moment du build).
  site: process.env.SITE_URL ?? 'https://carnethebdo.com',

  // Rendu serveur : nécessaire pour les comptes, la publication et la base de données.
  output: 'server',
  adapter: node({ mode: 'standalone' }),

  // La vérification d'origine d'Astro échoue derrière le proxy de Hostinger :
  // elle est remplacée par celle de src/lib/securite.ts (appelée dans le middleware).
  security: { checkOrigin: false },

  // Préchargement des liens au survol pour une navigation plus rapide.
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },

  env: {
    schema: {
      // Dossier où sont stockées la base SQLite et les photos téléversées.
      DATA_DIR: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Compte administrateur créé au démarrage s'il n'existe aucun administrateur.
      ADMIN_EMAIL: envField.string({ context: 'server', access: 'secret', optional: true }),
      ADMIN_PASSWORD: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Mot de passe des comptes de démonstration (données fictives).
      DEMO_PASSWORD: envField.string({ context: 'server', access: 'secret', optional: true }),
      // « 1 » pour insérer les contenus fictifs de démonstration (activé d'office en développement).
      CARNET_DEMO: envField.string({ context: 'server', access: 'secret', optional: true }),
      // « 0 » pour publier directement sans validation par un administrateur.
      MODERATION_A_PRIORI: envField.string({ context: 'server', access: 'public', optional: true, default: '1' }),
      // Code de vérification Google Search Console (méthode « Balise HTML »), facultatif.
      GOOGLE_SITE_VERIFICATION: envField.string({ context: 'server', access: 'public', optional: true }),
      // Connexion avec Google, Facebook et TikTok : un bouton n'apparaît que si ses deux clés sont définies.
      GOOGLE_CLIENT_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      GOOGLE_CLIENT_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      FACEBOOK_APP_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      FACEBOOK_APP_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      TIKTOK_CLIENT_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      TIKTOK_CLIENT_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Envoi des e-mails (mot de passe oublié) via le serveur de Google Workspace.
      // SMTP_USER : adresse Google Workspace qui envoie ; SMTP_PASSWORD : mot de passe d'application Google.
      SMTP_HOST: envField.string({ context: 'server', access: 'secret', optional: true, default: 'smtp.gmail.com' }),
      SMTP_PORT: envField.number({ context: 'server', access: 'secret', optional: true, default: 465 }),
      SMTP_USER: envField.string({ context: 'server', access: 'secret', optional: true }),
      SMTP_PASSWORD: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Nom et adresse affichés comme expéditeur (par défaut : « Carnet Hebdo <SMTP_USER> »).
      EMAIL_EXPEDITEUR: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
