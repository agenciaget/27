// Junta as migrações em um único arquivo (supabase/bundle.sql) para colar no SQL Editor do Supabase.
// Uso: npm run db:bundle
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "supabase", "migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const parts = files.map((f) => `-- >>> ${f}\n${readFileSync(join(dir, f), "utf8").trim()}\n`);
const out = `-- Gerado por scripts/bundle-migrations.mjs. NÃO edite: altere as migrações e gere de novo.\n-- Execute UMA vez em um projeto Supabase novo.\n\n${parts.join("\n")}`;
writeFileSync(join(process.cwd(), "supabase", "bundle.sql"), out);
console.log(`supabase/bundle.sql gerado com ${files.length} migração(ões).`);
