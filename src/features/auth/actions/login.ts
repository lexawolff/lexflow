"use server";

import {
  redirect,
} from "next/navigation";

import {
  prisma,
} from "@/lib/prisma";

import {
  createClient,
} from "@/lib/supabase/server";

import {
  provisionSignupAccount,
  refreshSessionAfterSignup,
  SIGNUP_REJECTED_MESSAGE,
} from "../lib/signup";

import {
  authErrorMessage,
} from "../lib/auth-error-message";

import {
  isCaptchaError,
  isCaptchaMissing,
  readCaptchaToken,
} from "../lib/captcha";

import {
  loginSchema,
} from "../schemas/auth-schema";

export type LoginState = {
  error:
    string | null;
};

export async function loginAction(
  _previousState:
    LoginState,

  formData:
    FormData,
): Promise<LoginState> {
  const parsed =
    loginSchema.safeParse({
      email:
        formData.get(
          "email",
        ),

      password:
        formData.get(
          "password",
        ),
    });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]
          ?.message ??
        "Dados inválidos.",
    };
  }

  const captchaToken =
    readCaptchaToken(formData);

  if (isCaptchaMissing(captchaToken)) {
    return {
      error:
        authErrorMessage({ code: "captcha_failed" }, ""),
    };
  }

  const supabase =
    await createClient();

  const {
    data,
    error,
  } =
    await supabase.auth.signInWithPassword({
      email:
        parsed.data.email,

      password:
        parsed.data.password,

      options: {
        captchaToken,
      },
    });

  if (isCaptchaError(error)) {
    return {
      error:
        authErrorMessage(error, ""),
    };
  }

  if (
    error?.code ===
    "email_not_confirmed"
  ) {
    return {
      error:
        "Confirme seu e-mail antes de entrar: abra o link que enviamos no cadastro. Se não encontrar, confira a caixa de spam.",
    };
  }

  if (
    error ||
    !data.user
  ) {
    return {
      error:
        "E-mail ou senha inválidos.",
    };
  }

  /*
   * A identidade também precisa
   * existir no LexFlow.
   */
  const user =
    await prisma.user.findUnique({
      where: {
        id:
          data.user.id,
      },

      select: {
        id: true,
      },
    });

  if (!user) {
    /*
     * Cadastro público confirmado em outro
     * aparelho: o escritório é criado agora,
     * no primeiro acesso.
     */
    let provisioned = false;

    try {
      const result =
        await provisionSignupAccount(
          data.user,
        );

      if (result === "rejected") {
        await supabase.auth.signOut({
          scope: "local",
        });

        return {
          error:
            SIGNUP_REJECTED_MESSAGE,
        };
      }

      provisioned =
        result !== "not-eligible";

      if (result === "created") {
        await refreshSessionAfterSignup(
          supabase,
        );
      }
    } catch {
      console.error(
        "Falha ao criar escritório no primeiro acesso.",
      );
    }

    if (!provisioned) {
      await supabase.auth.signOut();

      return {
        error:
          "Este usuário não possui acesso ao LexFlow.",
      };
    }
  }

  redirect(
    "/dashboard",
  );
}