"use client";

import {
  useActionState,
  useState,
} from "react";

import Link from "next/link";

import {
  CheckCircle2,
  Loader2,
} from "lucide-react";

import {
  CaptchaField,
} from "@/features/auth/components/captcha-field";

import {
  joinWaitlist,
  type WaitlistState,
} from "../actions/join-waitlist";

const initialState: WaitlistState = {
  status: "idle",
  message: null,
};

const inputClass =
  "h-12 w-full rounded-xl border border-white/20 bg-white px-4 text-base text-slate-950 outline-none transition placeholder:text-slate-400 focus:ring-4 focus:ring-blue-400/40";

/* Lista de espera: nome e e-mail para avisar quando o cadastro abrir. */
export function WaitlistForm({
  captcha,
}: {
  // A verificação só aparece quando o servidor consegue conferi-la.
  captcha: boolean;
}) {
  const [state, action, pending] = useActionState(joinWaitlist, initialState);

  // Controlados: um erro não apaga o que já foi digitado.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  if (state.status === "done") {
    return (
      <p
        role="status"
        className="relative mx-auto mt-8 flex max-w-md items-center gap-3 rounded-2xl bg-emerald-500/15 px-5 py-4 text-left text-base text-emerald-100"
      >
        <CheckCircle2 className="size-6 shrink-0 text-emerald-300" aria-hidden="true" />
        {state.message}
      </p>
    );
  }

  return (
    <form
      action={action}
      className="relative mx-auto mt-8 max-w-md space-y-4 text-left"
    >
      <div>
        <label htmlFor="waitlist-name" className="mb-1.5 block text-sm font-medium text-slate-200">
          Seu nome
        </label>

        <input
          id="waitlist-name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="waitlist-email" className="mb-1.5 block text-sm font-medium text-slate-200">
          Seu e-mail
        </label>

        <input
          id="waitlist-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="voce@escritorio.com.br"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClass}
        />
      </div>

      {/* Invisível para pessoas: só robôs preenchem. */}
      <div hidden>
        <label>
          Site
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {captcha ? <CaptchaField /> : null}

      {state.status === "error" ? (
        <p role="alert" className="rounded-xl bg-red-500/20 px-4 py-3 text-sm text-red-100">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-7 text-base font-semibold text-white transition hover:bg-blue-500 disabled:opacity-70"
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        {pending ? "Enviando..." : "Quero ser avisado"}
      </button>

      <p className="text-center text-xs leading-relaxed text-slate-400">
        Ao enviar, você concorda em receber um e-mail quando o cadastro abrir.
        Veja a{" "}
        <Link href="/privacidade" className="underline hover:text-white">
          Política de Privacidade
        </Link>
        .
      </p>
    </form>
  );
}
