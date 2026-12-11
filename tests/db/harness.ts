import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Sobe um Postgres em memória (PGlite) com um "auth" mínimo compatível com o Supabase
 * e aplica todas as migrations. Usado para validar schema e RLS sem Docker.
 */
export async function createTestDb({ withSeed = false } = {}) {
  const db = new PGlite({ extensions: { pg_trgm, unaccent } });
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create role authenticated nologin;
    create role anon nologin;
  `);

  const dir = join(process.cwd(), "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    if (!withSeed && f.includes("seed")) continue;
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }

  await db.exec(`
    grant usage on schema public, extensions to authenticated, anon;
    grant all on all tables in schema public to authenticated;
    grant execute on all functions in schema public, extensions to authenticated;
  `);
  return db;
}

export async function createUser(db: PGlite, id: string, email: string) {
  await db.query("insert into auth.users (id, email) values ($1, $2)", [id, email]);
}

/** Executa `fn` como usuário autenticado (RLS ativa). */
export async function asUser<T>(db: PGlite, userId: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; set request.jwt.claim.sub = '${userId}';`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; reset request.jwt.claim.sub;`);
  }
}
