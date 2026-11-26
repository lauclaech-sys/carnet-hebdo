declare namespace App {
  interface Locals {
    /** Utilisateur connecté, ou null pour un visiteur. */
    utilisateur: import('./lib/types').Utilisateur | null;
  }
}
