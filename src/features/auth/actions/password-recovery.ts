"use server";

import {
  redirect,
} from "next/navigation";

import {
  createClient,
} from "@/lib/supabase/server";

import {
  getAppOrigin,
} from "../lib/app-origin";

import {
  authErrorMessage,
} from "../lib/auth-error-message";

import {
  isCaptchaError,
  isCaptchaMissing,
  readCaptchaToken,
} from "../lib/captcha";

import {
  newPasswordFormSchema,
  requestPasswordResetSchema,
} from "../schemas/auth-schema";

export type RequestPasswordResetState = {
  error: string | null;
  sent: boolean;
};

export type UpdatePasswordState = {
  error: string | null;
};

/*
 * "Esqueci minha senha": o Supabase envia o e-mail com o link.
 * O link volta para /auth/callback, que abre a sessão e leva a
 * /redefinir-senha. O Supabase só aceita o redirectTo se ele estiver
 * em Authentication > URL Configuration > Redirect URLs.
 */
export async function requestPasswordResetAction(
  _previousState: RequestPasswordResetState,
  formData: FormData,
): Promise<RequestPasswordResetState> {
  const parsed =
    requestPasswordResetSchema.safeParse({
      email: formData.get("email"),
    });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Informe um e-mail válido.",
      sent: false,
    };
  }

  const captchaToken = readCaptchaToken(formData);

  if (isCaptchaMissing(captchaToken)) {
    return {
      error: authErrorMessage({ code: "captcha_failed" }, ""),
      sent: false,
    };
  }

  const supabase = await createClient();
  const origin = await getAppOrigin();

  const { error } =
    await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      {
        redirectTo: `${origin}/auth/callback?next=/redefinir-senha`,
        captchaToken,
      },
    );

  if (error) {
    console.error(
      "Falha ao solicitar redefinição de senha:",
      error.code ?? error.status ?? "sem código",
    );

    // Limite de envio e verificação de segurança são os únicos erros
    // mostrados; os demais não revelam se o e-mail existe.
    if (
      isCaptchaError(error) ||
      error.status === 429 ||
      error.code === "over_email_send_rate_limit" ||
      error.code === "over_request_rate_limit"
    ) {
      return {
        error: authErrorMessage(error, ""),
        sent: false,
      };
    }
  }

  // Mesma resposta para e-mail cadastrado ou não.
  return {
    error: null,
    sent: true,
  };
}

/*
 * Define a nova senha usando a sessão aberta pelo link do e-mail.
 */
export async function updatePasswordAction(
  _previousState: UpdatePasswordState,
  formData: FormData,
): Promise<UpdatePasswordState> {
  const parsed =
    newPasswordFormSchema.safeParse({
      password: formData.get("password"),
      passwordConfirm: formData.get("passwordConfirm"),
    });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Dados inválidos.",
    };
  }

  const supabase = await createClient();

  const {
    data: userData,
  } = await supabase.auth.getUser();

  if (!userData.user) {
    return {
      error: "O link expirou. Solicite uma nova redefinição de senha.",
    };
  }

  const { error } =
    await supabase.auth.updateUser({
      password: parsed.data.password,
    });

  if (error) {
    console.error(
      "Falha ao redefinir senha:",
      error.code ?? error.status ?? "sem código",
    );

    return {
      error: authErrorMessage(
        error,
        "Não foi possível redefinir a senha. Solicite um novo link.",
      ),
    };
  }

  redirect("/dashboard");
}
