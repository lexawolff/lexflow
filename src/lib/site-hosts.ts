/*
 * Endereços do LexFlow. O sistema fica em APP_URL (app.lexflowjuridico.com.br).
 * O domínio principal, sem o "app." (e com "www."), mostra só a apresentação
 * e os documentos legais; o resto leva ao sistema.
 * Sem dependências de servidor: usado no middleware e nas páginas.
 */

// Páginas servidas também no domínio principal.
const PUBLIC_SITE_PATHS = new Set([
  "/",
  "/termos",
  "/privacidade",
]);

// Domínio principal derivado do endereço do sistema (null fora de "app.").
export function getPublicSiteOrigin(
  appUrl: string,
): string | null {
  try {
    const app = new URL(appUrl);

    if (!app.hostname.startsWith("app.")) {
      return null;
    }

    return `${app.protocol}//${app.hostname.slice("app.".length)}`;
  } catch {
    return null;
  }
}

/*
 * Para onde mandar um pedido feito ao domínio principal: null quando é uma
 * página dele (serve normalmente) ou quando o pedido já é para o sistema.
 */
export function getPublicSiteRedirect(
  requestUrl: URL,
  appUrl: string,
): URL | null {
  const siteOrigin = getPublicSiteOrigin(appUrl);

  if (!siteOrigin) {
    return null;
  }

  const siteHost = new URL(siteOrigin).hostname;
  const host = requestUrl.hostname;

  if (host !== siteHost && host !== `www.${siteHost}`) {
    return null;
  }

  const path = `${requestUrl.pathname}${requestUrl.search}`;

  // Páginas do site: um endereço só, sem o "www.".
  if (PUBLIC_SITE_PATHS.has(requestUrl.pathname)) {
    return host === siteHost ? null : new URL(path, siteOrigin);
  }

  // Login, cadastro, painel e demais rotas ficam no sistema.
  return new URL(path, appUrl);
}

// Pedido ao domínio principal (sem sessão do sistema).
export function isPublicSiteHost(
  requestUrl: URL,
  appUrl: string,
): boolean {
  const siteOrigin = getPublicSiteOrigin(appUrl);

  if (!siteOrigin) {
    return false;
  }

  const siteHost = new URL(siteOrigin).hostname;

  return (
    requestUrl.hostname === siteHost ||
    requestUrl.hostname === `www.${siteHost}`
  );
}
