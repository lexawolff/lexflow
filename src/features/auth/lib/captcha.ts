/*
 * Verificação contra robôs (Cloudflare Turnstile), conferida pelo próprio
 * Supabase Auth no cadastro, no login, na recuperação de senha e no reenvio
 * da confirmação. Por isso não dá para contornar chamando o Supabase direto.
 *
 * A chave pública fica em NEXT_PUBLIC_TURNSTILE_SITE_KEY; a chave secreta
 * fica só no painel do Supabase (Authentication > Bot and Abuse Protection).
 * Sem a chave pública, o campo não aparece e nada é exigido: nesse caso o
 * CAPTCHA também precisa estar desligado no Supabase.
 */

export const CAPTCHA_FIELD = "captchaToken";

export function getCaptchaSiteKey(): string | null {
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();

  return key ? key : null;
}

// Token enviado pelo formulário; vazio vira undefined.
export function readCaptchaToken(
  formData: FormData,
): string | undefined {
  const value = formData.get(CAPTCHA_FIELD);

  return typeof value === "string" && value.trim()
    ? value.trim()
    : undefined;
}

// Com o CAPTCHA configurado, pedido sem token nem chega ao Supabase.
export function isCaptchaMissing(
  token: string | undefined,
): boolean {
  return getCaptchaSiteKey() !== null && !token;
}

// Recusa do Supabase por token ausente, inválido, vencido ou já usado.
export function isCaptchaError(
  error: { code?: string } | null | undefined,
): boolean {
  return error?.code === "captcha_failed";
}
