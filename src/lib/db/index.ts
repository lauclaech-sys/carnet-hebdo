import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DATA_DIR } from 'astro:env/server';
import { MIGRATIONS } from './schema';
import { initialiserDonnees } from './seed';

/** Dossier des données (base, photos et vidéos). */
export const dossierDonnees = resolve(DATA_DIR ?? './data');
export const dossierPhotos = join(dossierDonnees, 'photos');
export const dossierVideos = join(dossierDonnees, 'videos');

let instance: DatabaseSync | undefined;
let pret: Promise<void> | undefined;

/**
 * Base SQLite (module `node:sqlite` intégré à Node.js : aucune dépendance native à compiler).
 * Ouverte une seule fois par processus.
 */
export function db(): DatabaseSync {
  if (!instance) {
    mkdirSync(dossierPhotos, { recursive: true });
    mkdirSync(dossierVideos, { recursive: true });
    instance = new DatabaseSync(join(dossierDonnees, 'carnet-hebdo.sqlite'));
    instance.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    migrer(instance);
  }
  return instance;
}

/** S'assure que la base est migrée et que les données de référence sont présentes. */
export function basePrete(): Promise<void> {
  pret ??= initialiserDonnees(db());
  return pret;
}

function migrer(base: DatabaseSync): void {
  const { user_version: version } = base.prepare('PRAGMA user_version').get() as { user_version: number };
  for (let i = version; i < MIGRATIONS.length; i++) {
    base.exec('BEGIN');
    try {
      const migration = MIGRATIONS[i]!;
      if (typeof migration === 'string') base.exec(migration);
      else migration(base);
      base.exec(`PRAGMA user_version = ${i + 1}`);
      base.exec('COMMIT');
    } catch (erreur) {
      base.exec('ROLLBACK');
      throw erreur;
    }
  }
}

/** Exécute une fonction dans une transaction. */
export function transaction<T>(fn: () => T): T {
  const base = db();
  base.exec('BEGIN');
  try {
    const resultat = fn();
    base.exec('COMMIT');
    return resultat;
  } catch (erreur) {
    base.exec('ROLLBACK');
    throw erreur;
  }
}

/** Convertit un booléen en entier SQLite. */
export const bool = (v: boolean | undefined | null): number => (v ? 1 : 0);
