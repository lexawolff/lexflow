import "server-only";

import {
  google,
} from "googleapis";

import {
  decryptSecret,
} from "@/lib/crypto";

// Permissão de ver e editar eventos: sem ela, nada sincroniza.
export const GOOGLE_CALENDAR_EVENTS_SCOPE =
  "https://www.googleapis.com/auth/calendar.events";

export const GOOGLE_CALENDAR_SCOPES = [
  "openid",
  "email",
  GOOGLE_CALENDAR_EVENTS_SCOPE,
];

/*
 * O Google deixa a pessoa desmarcar permissões na tela de autorização.
 * Confere se a da agenda foi mesmo concedida.
 */
export function hasCalendarEventsScope(
  grantedScopes: string | null | undefined,
): boolean {
  return (grantedScopes ?? "")
    .split(" ")
    .includes(GOOGLE_CALENDAR_EVENTS_SCOPE);
}

function requireGoogleEnv(
  name:
    | "GOOGLE_CLIENT_ID"
    | "GOOGLE_CLIENT_SECRET"
    | "GOOGLE_REDIRECT_URI",
): string {
  const value =
    process.env[name];

  if (!value) {
    throw new Error(
      `Variável de ambiente ${name} não configurada.`,
    );
  }

  return value;
}

export function createGoogleOAuthClient() {
  return new google.auth.OAuth2(
    requireGoogleEnv(
      "GOOGLE_CLIENT_ID",
    ),
    requireGoogleEnv(
      "GOOGLE_CLIENT_SECRET",
    ),
    requireGoogleEnv(
      "GOOGLE_REDIRECT_URI",
    ),
  );
}

export function createGoogleAuthorizationUrl(
  state: string,
) {
  const oauthClient =
    createGoogleOAuthClient();

  return oauthClient.generateAuthUrl({
    access_type:
      "offline",

    /*
     * Essencial na reconexão:
     * força nova tela de consentimento
     * para obter novo refresh_token.
     */
    prompt:
      "consent",

    include_granted_scopes:
      true,

    scope:
      GOOGLE_CALENDAR_SCOPES,

    state,
  });
}

// Acesso à agenda de uma conexão, a partir da chave guardada cifrada.
export function createCalendarApi(
  refreshTokenEncrypted: string,
) {
  const oauthClient =
    createGoogleOAuthClient();

  oauthClient.setCredentials({
    refresh_token:
      decryptSecret(
        refreshTokenEncrypted,
      ),
  });

  return google.calendar({
    version: "v3",
    auth: oauthClient,
  });
}
