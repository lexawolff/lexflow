import type {
  Metadata,
} from "next";

import {
  redirect,
} from "next/navigation";

import {
  isSignupEnabled,
} from "@/features/auth/lib/signup";

import {
  LandingPage,
} from "@/features/home/components/landing-page";

import {
  LEGAL_CONTACT_EMAIL,
} from "@/features/legal/legal-info";

import {
  getCurrentUser,
} from "@/lib/auth";

import {
  getAppUrl,
} from "@/lib/email";

import {
  getPublicSiteOrigin,
} from "@/lib/site-hosts";

import {
  BILLING_OPTIONS,
  PLAN_MAX_USERS,
} from "@/lib/plans";

import {
  TRIAL_DAYS,
} from "@/lib/trial";

import {
  isTurnstileEnabled,
} from "@/lib/turnstile";

export const metadata: Metadata = {
  title: {
    absolute: "LexFlow | Gestão para escritórios de advocacia",
  },
  description:
    "Clientes, processos, prazos, documentos, equipe e financeiro do escritório de advocacia em um só lugar.",
  // Página pública de apresentação: pode aparecer em buscadores.
  robots: {
    index: true,
    follow: true,
  },
  // Endereço oficial: o domínio principal (a mesma página existe no app.).
  alternates: {
    canonical:
      getPublicSiteOrigin(process.env.APP_URL ?? "") ??
      undefined,
  },
};

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/*
 * Quem já entrou vai direto ao painel; os demais veem a apresentação.
 */
export default async function HomePage() {
  const user =
    await getCurrentUser();

  if (user) {
    redirect(
      "/dashboard",
    );
  }

  const monthly = BILLING_OPTIONS.MONTHLY.amountCents;
  const yearly = BILLING_OPTIONS.YEARLY.amountCents;

  return (
    <LandingPage
      appUrl={getAppUrl()}
      signupOpen={isSignupEnabled()}
      waitlistCaptcha={isTurnstileEnabled()}
      trialDays={TRIAL_DAYS}
      monthlyPrice={formatPrice(monthly)}
      yearlyPrice={formatPrice(yearly)}
      yearlyPerMonth={formatPrice(Math.round(yearly / 12))}
      yearlySavings={formatPrice(monthly * 12 - yearly)}
      // Arredondado para cima, em reais inteiros: "menos de R$ 2 por dia".
      perDayCeiling={`R$ ${Math.ceil(monthly / 30 / 100)}`}
      maxUsers={PLAN_MAX_USERS}
      contactEmail={LEGAL_CONTACT_EMAIL}
    />
  );
}
