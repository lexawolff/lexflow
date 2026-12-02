"use server";

import {
  readCaptchaToken,
} from "@/features/auth/lib/captcha";

import {
  LEGAL_CONTACT_EMAIL,
} from "@/features/legal/legal-info";

import {
  sendEmail,
} from "@/lib/email";

import {
  prisma,
} from "@/lib/prisma";

import {
  verifyTurnstileToken,
} from "@/lib/turnstile";

import {
  buildNewEntryEmail,
} from "../emails/waitlist-emails";

import {
  waitlistSchema,
} from "../lib/waitlist-schema";

export type WaitlistState = {
  status: "idle" | "done" | "error";
  message: string | null;
};

const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Freios contra abuso: inscrições e avisos internos em 24 horas.
const MAX_ENTRIES_PER_DAY = 300;
const MAX_NOTICES_PER_DAY = 20;

const DONE: WaitlistState = {
  status: "done",
  message: "Pronto! Avisaremos por e-mail quando o cadastro abrir.",
};

function failure(message: string): WaitlistState {
  return { status: "error", message };
}

/*
 * Entrada na lista de espera (página pública). A resposta é a mesma para
 * e-mail novo ou repetido, para não revelar quem está na lista, e nada é
 * enviado ao e-mail digitado: só o contato@ recebe um aviso.
 */
export async function joinWaitlist(
  _previous: WaitlistState,
  formData: FormData,
): Promise<WaitlistState> {
  // Campo invisível: só robôs preenchem.
  const trap = formData.get("website");

  if (typeof trap === "string" && trap.trim()) {
    return DONE;
  }

  const parsed = waitlistSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
  });

  if (!parsed.success) {
    return failure(parsed.error.issues[0]?.message ?? "Confira os dados.");
  }

  if (!(await verifyTurnstileToken(readCaptchaToken(formData)))) {
    return failure(
      "Não foi possível concluir a verificação de segurança. Aguarde um instante e tente de novo.",
    );
  }

  const { name, email } = parsed.data;

  try {
    const existing = await prisma.waitlistEntry.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return DONE;
    }

    const today = await prisma.waitlistEntry.count({
      where: { createdAt: { gte: new Date(Date.now() - DAY_IN_MS) } },
    });

    if (today >= MAX_ENTRIES_PER_DAY) {
      return failure(
        `Recebemos muitos pedidos hoje. Tente amanhã ou escreva para ${LEGAL_CONTACT_EMAIL}.`,
      );
    }

    await prisma.waitlistEntry.create({ data: { name, email } });

    // Uma falha no aviso interno não atrapalha quem se inscreveu.
    if (today < MAX_NOTICES_PER_DAY) {
      await sendEmail({
        to: [LEGAL_CONTACT_EMAIL],
        replyTo: email,
        ...buildNewEntryEmail({ name, email }),
      }).catch(() => {
        console.error("Lista de espera: aviso interno não enviado.");
      });
    }

    return DONE;
  } catch (error) {
    // Dois envios ao mesmo tempo: o outro já gravou.
    if ((error as { code?: string } | null)?.code === "P2002") {
      return DONE;
    }

    // Não registrar o erro do Prisma: pode conter o e-mail.
    console.error("Lista de espera: falha ao gravar a inscrição.");

    return failure(
      `Não foi possível registrar agora. Tente de novo ou escreva para ${LEGAL_CONTACT_EMAIL}.`,
    );
  }
}
