import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// A Vercel bloqueia variáveis com prefixo NEXT_PUBLIC_ em alguns casos. Aceita também
// SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY (sem prefixo) e as injeta no bundle no build.
// São valores públicos por natureza: a segurança vem do RLS.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY;

const publicEnv: Record<string, string> = {};
if (supabaseUrl) publicEnv.NEXT_PUBLIC_SUPABASE_URL = supabaseUrl;
if (supabaseKey) publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY = supabaseKey;

const nextConfig: NextConfig = {
  env: publicEnv,
  // Cache de navegação no navegador: voltar a uma aba já visitada é instantâneo.
  // Toda Server Action chama revalidatePath, que limpa esse cache: nada fica desatualizado após salvar.
  experimental: { staleTimes: { dynamic: 120, static: 300 } },
  // o projeto fica dentro de outra pasta com package-lock: fixa a raiz do workspace
  turbopack: { root: __dirname },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
