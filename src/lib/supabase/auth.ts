import type { SupabaseClient } from "@supabase/supabase-js";

export type AuthUser = { id: string; email: string | null };

/**
 * Usuário da sessão, verificado pela assinatura do JWT (chaves assimétricas, JWKS em cache).
 * Evita a ida ao servidor de Auth a cada requisição, que é o que `getUser()` faz.
 */
export async function getAuthUser(supabase: SupabaseClient): Promise<AuthUser | null> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null };
}
