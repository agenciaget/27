import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "./auth";
import { supabaseEnv } from "./env";

const PUBLIC_PATHS = ["/login", "/auth", "/manifest.webmanifest", "/sw.js", "/icons", "/offline"];

/** Renova a sessão a cada requisição e protege as rotas do app. */
export async function updateSession(request: NextRequest) {
  const { url, key, configured } = supabaseEnv();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  if (!configured) {
    // Sem Supabase configurado, só a tela de login (que explica a configuração) funciona.
    if (isPublic) return NextResponse.next({ request });
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    return NextResponse.redirect(to);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url!, key!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims verifica o JWT localmente e só chama o Auth quando precisa renovar o token.
  const user = await getAuthUser(supabase);

  if (!user && !isPublic && path !== "/") {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.searchParams.set("next", path);
    return NextResponse.redirect(to);
  }
  if (user && path === "/login") {
    const to = request.nextUrl.clone();
    to.pathname = "/hoje";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}
