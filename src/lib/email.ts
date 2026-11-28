/**
 * Envoi des e-mails du site (mot de passe oublié) via le serveur SMTP de Google Workspace.
 *
 * Configuration (variables d'environnement) :
 *   SMTP_USER      adresse Google Workspace qui envoie (ex. contact@carnethebdo.com)
 *   SMTP_PASSWORD  mot de passe d'application Google (16 caractères)
 *   SMTP_HOST / SMTP_PORT (par défaut smtp.gmail.com:465), EMAIL_EXPEDITEUR (facultatif)
 *
 * Sans configuration, en développement, l'e-mail est affiché dans la console du serveur
 * (pratique pour tester) ; en production, l'envoi échoue proprement.
 */
import nodemailer from 'nodemailer';
import { EMAIL_EXPEDITEUR, SMTP_HOST, SMTP_PASSWORD, SMTP_PORT, SMTP_USER } from 'astro:env/server';

export interface Email {
  a: string;
  sujet: string;
  texte: string;
  html: string;
}

let transport: ReturnType<typeof nodemailer.createTransport> | undefined;

export function envoiConfigure(): boolean {
  return !!(SMTP_USER && SMTP_PASSWORD);
}

/** Envoie un e-mail ; renvoie true si l'envoi a réussi. */
export async function envoyerEmail(e: Email): Promise<boolean> {
  if (!envoiConfigure()) {
    if (import.meta.env.DEV) {
      console.info(`\n[e-mail non envoyé — SMTP non configuré]\nÀ : ${e.a}\nSujet : ${e.sujet}\n\n${e.texte}\n`);
      return true;
    }
    console.error('[e-mail] SMTP_USER / SMTP_PASSWORD non configurés : e-mail non envoyé.');
    return false;
  }
  transport ??= nodemailer.createTransport({
    host: SMTP_HOST ?? 'smtp.gmail.com',
    port: SMTP_PORT ?? 465,
    secure: (SMTP_PORT ?? 465) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
  try {
    await transport.sendMail({
      from: EMAIL_EXPEDITEUR || `Carnet Hebdo <${SMTP_USER}>`,
      to: e.a,
      subject: e.sujet,
      text: e.texte,
      html: e.html,
    });
    return true;
  } catch (erreur) {
    console.error('[e-mail] Échec de l’envoi :', erreur);
    return false;
  }
}

const echapper = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Gabarit HTML simple aux couleurs de la charte (styles en ligne, compatibles messageries). */
export function gabaritEmail(titre: string, paragraphes: string[], bouton?: { libelle: string; url: string }): string {
  const corps = paragraphes.map((p) => `<p style="margin:0 0 16px;line-height:1.5">${echapper(p)}</p>`).join('');
  const action = bouton
    ? `<p style="margin:24px 0"><a href="${echapper(bouton.url)}" style="display:inline-block;background:#ffd600;color:#151515;font-weight:700;text-decoration:none;padding:14px 24px;border-radius:8px">${echapper(bouton.libelle)}</a></p>
       <p style="margin:0 0 16px;font-size:13px;color:#626262;line-height:1.5">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br><span style="word-break:break-all">${echapper(bouton.url)}</span></p>`
    : '';
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f5f5f2;font-family:Arial,sans-serif;color:#252525">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
      <tr><td style="background:#151515;padding:16px 24px;color:#ffd600;font-weight:800;font-size:20px">Carnet Hebdo</td></tr>
      <tr><td style="padding:24px">
        <h1 style="margin:0 0 16px;font-size:22px;color:#151515">${echapper(titre)}</h1>
        ${corps}${action}
      </td></tr>
      <tr><td style="padding:16px 24px;background:#f5f5f2;font-size:12px;color:#626262">Le journal d’annonces et de bons plans au Congo-Brazzaville — carnethebdo.com</td></tr>
    </table>
  </td></tr></table></body></html>`;
}
