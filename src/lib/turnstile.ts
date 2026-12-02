import "server-only";

import {
  getCaptchaSiteKey,
} from "@/features/auth/lib/captcha";

const VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/*
 * Verificação contra robôs em formulários que não passam pelo Supabase
 * (o cadastro e o login são conferidos por ele). Precisa da chave secreta
 * do mesmo widget em TURNSTILE_SECRET_KEY; sem ela, fica desligada.
 */
export function isTurnstileEnabled(): boolean {
  return Boolean(
    process.env.TURNSTILE_SECRET_KEY?.trim() &&
      getCaptchaSiteKey(),
  );
}

export async function verifyTurnstileToken(
  token: string | undefined,
): Promise<boolean> {
  if (!isTurnstileEnabled()) {
    return true;
  }

  if (!token) {
    return false;
  }

  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({
        secret: process.env.TURNSTILE_SECRET_KEY!.trim(),
        response: token,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    const data = (await response.json()) as { success?: boolean };

    return data.success === true;
  } catch {
    console.error("Não foi possível conferir a verificação contra robôs.");

    return false;
  }
}
