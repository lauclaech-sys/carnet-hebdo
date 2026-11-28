import type { APIRoute } from 'astro';

/** Ancienne adresse de la page de contact : redirection permanente. */
export const GET: APIRoute = ({ redirect }) => redirect('/nous-joindre', 301);
