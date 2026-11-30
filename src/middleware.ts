import {
  type NextRequest,
  NextResponse,
} from "next/server";

import {
  updateSession,
} from "@/lib/supabase/proxy";

import {
  getPublicSiteRedirect,
  isPublicSiteHost,
} from "@/lib/site-hosts";

export async function middleware(
  request: NextRequest,
) {
  const appUrl =
    process.env.APP_URL?.trim() ||
    "http://localhost:3000";

  /*
   * Domínio principal (lexflowjuridico.com.br): só a apresentação e os
   * documentos; o resto vai para o sistema, em app.lexflowjuridico.com.br.
   */
  const redirect =
    getPublicSiteRedirect(
      request.nextUrl,
      appUrl,
    );

  if (redirect) {
    return NextResponse.redirect(
      redirect,
      308,
    );
  }

  // Páginas públicas do domínio principal não usam sessão.
  if (
    isPublicSiteHost(
      request.nextUrl,
      appUrl,
    )
  ) {
    return NextResponse.next();
  }

  return updateSession(
    request,
  );
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
