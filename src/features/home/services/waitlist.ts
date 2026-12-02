import "server-only";

import {
  isSignupEnabled,
} from "@/features/auth/lib/signup";

import {
  LEGAL_CONTACT_EMAIL,
} from "@/features/legal/legal-info";

import {
  getAppUrl,
  sendEmail,
} from "@/lib/email";

import {
  prisma,
} from "@/lib/prisma";

import {
  TRIAL_DAYS,
} from "@/lib/trial";

import {
  buildLaunchEmail,
} from "../emails/waitlist-emails";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Deixa folga no limite diário do Resend para as confirmações de cadastro.
const LAUNCH_EMAILS_PER_RUN = 40;

// Intervalo entre envios: o Resend limita os pedidos por segundo.
const PAUSE_MS = 600;

// Prazos informados na Política de Privacidade.
const KEEP_AFTER_NOTICE_DAYS = 90;
const KEEP_DAYS = 365;

/*
 * Avisa a lista de espera que o cadastro abriu, um e-mail por pessoa. Só
 * envia com o cadastro aberto E com WAITLIST_NOTIFY="true": abrir o
 * cadastro para um teste não dispara e-mails sem querer.
 */
export async function sendWaitlistLaunchEmails(
  now: Date = new Date(),
  pauseMs: number = PAUSE_MS,
) {
  if (
    process.env.WAITLIST_NOTIFY !== "true" ||
    !isSignupEnabled()
  ) {
    return { sent: 0, failed: 0 };
  }

  const entries = await prisma.waitlistEntry.findMany({
    where: { notifiedAt: null },
    orderBy: { createdAt: "asc" },
    take: LAUNCH_EMAILS_PER_RUN,
    select: { id: true, email: true },
  });

  const content = buildLaunchEmail({
    appUrl: getAppUrl(),
    trialDays: TRIAL_DAYS,
    contactEmail: LEGAL_CONTACT_EMAIL,
  });

  let sent = 0;
  let failed = 0;

  for (const entry of entries) {
    // Marca antes de enviar: ninguém recebe o aviso duas vezes.
    const claimed = await prisma.waitlistEntry.updateMany({
      where: { id: entry.id, notifiedAt: null },
      data: { notifiedAt: now },
    });

    if (claimed.count === 0) {
      continue;
    }

    try {
      await sendEmail({
        to: [entry.email],
        replyTo: LEGAL_CONTACT_EMAIL,
        idempotencyKey: `waitlist-launch-${entry.id}`,
        ...content,
      });

      sent += 1;
    } catch {
      failed += 1;
      console.error("Lista de espera: aviso de abertura não enviado:", entry.id);

      // Volta para a fila da próxima execução.
      await prisma.waitlistEntry.updateMany({
        where: { id: entry.id, notifiedAt: now },
        data: { notifiedAt: null },
      });
    }

    await new Promise((resolve) => setTimeout(resolve, pauseMs));
  }

  return { sent, failed };
}

// Apaga quem foi avisado há mais de 90 dias ou se inscreveu há mais de um ano.
export async function deleteOldWaitlistEntries(
  now: Date = new Date(),
) {
  const { count } = await prisma.waitlistEntry.deleteMany({
    where: {
      OR: [
        { notifiedAt: { lte: new Date(now.getTime() - KEEP_AFTER_NOTICE_DAYS * DAY_IN_MS) } },
        { createdAt: { lte: new Date(now.getTime() - KEEP_DAYS * DAY_IN_MS) } },
      ],
    },
  });

  return { deleted: count };
}
