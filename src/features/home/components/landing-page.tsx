import Link from "next/link";

import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CalendarSync,
  Check,
  ChevronDown,
  FileLock2,
  Landmark,
  ListChecks,
  LockKeyhole,
  MapPin,
  ReceiptText,
  Scale,
  ShieldCheck,
  UserRoundSearch,
  Users,
  Wallet,
} from "lucide-react";

import {
  WaitlistForm,
} from "./waitlist-form";

type LandingPageProps = {
  // Endereço do sistema: a página também é servida no domínio principal.
  appUrl: string;
  // Cadastro público aberto: os botões levam ao teste grátis.
  signupOpen: boolean;
  // Verificação contra robôs na lista de espera.
  waitlistCaptcha: boolean;
  trialDays: number;
  monthlyPrice: string;
  yearlyPrice: string;
  yearlyPerMonth: string;
  yearlySavings: string;
  perDayCeiling: string;
  maxUsers: number;
  contactEmail: string;
};

const PAINS = [
  "O prazo estava anotado… em algum lugar.",
  "Ninguém sabe se o cliente já mandou os documentos.",
  "A senha Gov.br do cliente está num papel ou perdida no WhatsApp.",
  "A RPV saiu, e o honorário ficou para depois.",
  "Cada pessoa da equipe tem a sua própria planilha.",
  "Você só descobre quem pagou quando confere o extrato.",
];

const FEATURES = [
  {
    icon: CalendarClock,
    title: "Prazos à vista antes que virem problema",
    text: "Prazos processuais, audiências, perícias e prorrogações de benefício em uma agenda só, com o quadro do dia mostrando o que vence hoje e o que já atrasou.",
  },
  {
    icon: UserRoundSearch,
    title: "A ficha completa do cliente em um clique",
    text: "Dados pessoais, processos administrativos e judiciais, andamentos, documentos e todo o histórico do atendimento no mesmo lugar.",
  },
  {
    icon: ListChecks,
    title: "A equipe sabe o que fazer hoje",
    text: "Fila de trabalho com prioridade, responsável e situação de cada tarefa, sempre ligada ao cliente e ao processo.",
  },
  {
    icon: Wallet,
    title: "Saiba quanto vai entrar no caixa",
    text: "Honorários, parcelas, contas a pagar e fluxo de caixa, com os recebimentos atrasados destacados para você cobrar na hora certa.",
  },
  {
    icon: Landmark,
    title: "Honorário de RPV não se perde mais",
    text: "Acompanhe cada RPV e precatório até o pagamento, com o cálculo dos honorários contratuais e do valor líquido do cliente.",
  },
  {
    icon: FileLock2,
    title: "Documentos e senhas Gov.br protegidos",
    text: "Arquivos de cada cliente em armazenamento privado e senhas Gov.br cifradas, vistas só por quem tem permissão, com registro de cada acesso.",
  },
];

const STEPS = [
  {
    title: "Crie a conta em poucos minutos",
    text: "Informe os dados do escritório e o seu acesso. Não pedimos cartão de crédito para testar.",
  },
  {
    title: "Cadastre os clientes e convide a equipe",
    text: "Cada pessoa entra com a própria senha e uma função: advogado, estagiário, financeiro e outras.",
  },
  {
    title: "Trabalhe com tudo à vista",
    text: "Prazos do dia, tarefas da equipe e o que entra no caixa, sem caçar informação em planilha.",
  },
];

const SECURITY = [
  { icon: MapPin, text: "Banco de dados e servidores em São Paulo." },
  { icon: Users, text: "Dados de cada escritório separados e vistos só pela equipe dele." },
  { icon: LockKeyhole, text: "Senhas Gov.br cifradas, com registro de quem viu ou copiou." },
  { icon: ShieldCheck, text: "Tratamento de dados conforme a LGPD, com contrato de operador nos Termos de Uso." },
];

export function LandingPage({
  appUrl,
  signupOpen,
  waitlistCaptcha,
  trialDays,
  monthlyPrice,
  yearlyPrice,
  yearlyPerMonth,
  yearlySavings,
  perDayCeiling,
  maxUsers,
  contactEmail,
}: LandingPageProps) {
  // Com o cadastro fechado, os botões levam à lista de espera, no fim da página.
  const ctaHref = signupOpen
    ? `${appUrl}/cadastro`
    : "#lista-de-espera";
  const ctaLabel = signupOpen
    ? `Começar teste grátis de ${trialDays} dias`
    : "Quero ser avisado quando abrir";
  const shortCtaLabel = signupOpen ? "Teste grátis" : "Lista de espera";

  const faq = [
    {
      question: "Preciso instalar alguma coisa?",
      answer: "Não. O LexFlow funciona no navegador: é só entrar com o seu e-mail e senha.",
    },
    {
      question: "Como funciona o teste grátis?",
      answer: `São ${trialDays} dias com todos os recursos, sem cartão de crédito. Se não assinar, o escritório fica disponível só para consulta, e nada é apagado na hora: você tem 90 dias para decidir.`,
    },
    {
      question: "Posso cancelar quando quiser?",
      answer: "Sim, sem multa, pela própria área de assinatura. O acesso continua até o fim do período já pago. E, se desistir em até 7 dias do primeiro pagamento, devolvemos o valor integral.",
    },
    {
      question: "Os dados dos meus clientes ficam seguros?",
      answer: "Ficam armazenados em São Paulo, separados por escritório, com as senhas Gov.br cifradas e acesso registrado. O escritório é o controlador dos dados e o LexFlow atua como operador, conforme a LGPD.",
    },
    {
      question: "Quantas pessoas podem usar?",
      answer: `Até ${maxUsers} usuários por escritório, contando o proprietário, sem custo adicional por pessoa. Precisa de mais? Escreva para ${contactEmail}.`,
    },
    {
      question: "Serve para o meu escritório?",
      answer: "O LexFlow foi pensado para advogados autônomos e pequenos escritórios, com recursos próprios da área previdenciária, como perícias, prorrogação de benefício, RPV e precatórios, e funciona também para outras áreas.",
    },
    {
      question: "E se eu decidir sair?",
      answer: "Seus dados são do escritório. Ao encerrar, você pode pedir a exportação em planilhas e arquivos, como prevê a cláusula 10 dos Termos de Uso.",
    },
  ];

  return (
    <div className="min-h-screen scroll-smooth bg-background text-foreground">
      {/* ======================= TOPO ======================= */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/95 text-white backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-3"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-white/10">
              <Scale className="size-5" aria-hidden="true" />
            </span>

            <span>
              <span className="block font-semibold leading-tight">LexFlow</span>
              <span className="block text-xs text-slate-400">Gestão Jurídica</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
            <a href="#recursos" className="transition hover:text-white">Recursos</a>
            <a href="#como-funciona" className="transition hover:text-white">Como funciona</a>
            <a href="#preco" className="transition hover:text-white">Preço</a>
            <a href="#duvidas" className="transition hover:text-white">Dúvidas</a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href={`${appUrl}/login`}
              className="inline-flex h-9 items-center justify-center rounded-lg px-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white"
            >
              Entrar
            </Link>

            <a
              href={ctaHref}
              className="hidden h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 sm:inline-flex"
            >
              {shortCtaLabel}
            </a>
          </div>
        </div>
      </header>

      {/* ======================= APRESENTAÇÃO ======================= */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 size-[36rem] rounded-full bg-blue-600/25 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-slate-300">
              <BadgeCheck className="size-3.5 text-blue-300" aria-hidden="true" />
              Para escritórios de advocacia · dados no Brasil
            </p>

            <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Chega de prazo em planilha e honorário esquecido.
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
              O LexFlow reúne clientes, processos, agenda, documentos e
              financeiro em um só sistema, para a equipe saber o que fazer
              hoje e você saber quanto vai receber.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={ctaHref}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-base font-semibold text-primary-foreground shadow-lg shadow-blue-950/40 transition hover:bg-primary/90"
              >
                {ctaLabel}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>

              <a
                href="#como-funciona"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 px-6 text-base font-semibold transition hover:bg-white/10"
              >
                Ver como funciona
              </a>
            </div>

            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-300">
              {(signupOpen
                ? ["Sem cartão de crédito", "Pronto em minutos", "Cancele quando quiser"]
                : ["Cadastro de novos escritórios abre em breve", "Sem cartão para testar"]
              ).map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-1.5"
                >
                  <Check className="size-4 text-emerald-400" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <ProductPreview />
        </div>
      </section>

      <main>
        {/* ======================= DORES ======================= */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              A rotina sem sistema
            </p>

            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Reconhece alguma dessas situações?
            </h2>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PAINS.map((pain) => (
              <li
                key={pain}
                className="rounded-2xl border bg-card p-5 text-base leading-relaxed"
              >
                <span className="mb-3 flex size-7 items-center justify-center rounded-full bg-red-100 text-sm font-bold text-red-700 dark:bg-red-950/50 dark:text-red-300">
                  !
                </span>
                {pain}
              </li>
            ))}
          </ul>

          <p className="mt-10 text-xl font-semibold">
            Cada uma delas custa tempo, dinheiro e, às vezes, um cliente.{" "}
            <span className="text-primary">O LexFlow foi feito para acabar com isso.</span>
          </p>
        </section>

        {/* ======================= RECURSOS ======================= */}
        <section
          id="recursos"
          className="scroll-mt-20 border-y bg-muted/30"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                Recursos
              </p>

              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Tudo o que o escritório precisa, conectado
              </h2>

              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                Em vez de cinco ferramentas que não conversam entre si, um
                sistema só, em que o cliente, o processo, o prazo e o
                honorário estão ligados.
              </p>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <article
                  key={title}
                  className="rounded-2xl border bg-card p-6 shadow-sm"
                >
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>

                  <h3 className="mt-5 text-lg font-semibold leading-snug">{title}</h3>

                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ======================= COMO FUNCIONA ======================= */}
        <section
          id="como-funciona"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6"
        >
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Como funciona
            </p>

            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Do cadastro ao escritório organizado em três passos
            </h2>
          </div>

          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="relative rounded-2xl border bg-card p-6"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                  {index + 1}
                </span>

                <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>

                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ======================= GOOGLE AGENDA ======================= */}
        <section className="bg-slate-950 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="flex size-12 items-center justify-center rounded-2xl bg-white/10">
                <CalendarSync className="size-6" aria-hidden="true" />
              </span>

              <h2 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
                Os compromissos também no seu celular
              </h2>

              <p className="mt-4 text-lg leading-relaxed text-slate-300">
                Com a integração opcional com o Google Agenda, cada pessoa da
                equipe vê os prazos e audiências do escritório na própria
                agenda, com os avisos do celular.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-6 sm:p-8">
              <ul className="space-y-3 text-sm leading-relaxed text-slate-200">
                {[
                  "Conexão feita por cada pessoa, em Configurações > Integrações.",
                  "Os compromissos do escritório vão para o Google, e as mudanças feitas lá voltam para o LexFlow.",
                  "Seus eventos pessoais aparecem na sua agenda do LexFlow só para você, sem serem guardados.",
                  "Você escolhe quais eventos de trabalho que já estavam no Google viram compromissos do escritório.",
                  "A conexão pode ser desfeita a qualquer momento, e a autorização é revogada no Google.",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex gap-3"
                  >
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <Link
                href="/privacidade#google"
                className="mt-6 inline-flex text-sm font-semibold text-blue-300 underline underline-offset-4 hover:text-blue-200"
              >
                Como o LexFlow trata os dados do Google
              </Link>
            </div>
          </div>
        </section>

        {/* ======================= SEGURANÇA ======================= */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                Segurança e LGPD
              </p>

              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Os dados dos seus clientes tratados com o cuidado que merecem
              </h2>

              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                Documentos pessoais, laudos e senhas Gov.br exigem mais do que
                uma planilha compartilhada.
              </p>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2">
              {SECURITY.map(({ icon: Icon, text }) => (
                <li
                  key={text}
                  className="flex gap-3 rounded-2xl border bg-card p-5 text-sm leading-relaxed"
                >
                  <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ======================= PREÇO ======================= */}
        <section
          id="preco"
          className="scroll-mt-20 border-y bg-muted/30"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                Preço
              </p>

              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                Um preço simples, para o escritório inteiro
              </h2>

              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                Sem custo por usuário, sem taxa de implantação e sem fidelidade.
              </p>
            </div>

            <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
              <PriceCard
                name="Mensal"
                price={monthlyPrice}
                period="por mês"
                note={`Menos de ${perDayCeiling} por dia para o escritório todo.`}
                ctaHref={ctaHref}
                ctaLabel={signupOpen ? "Começar teste grátis" : "Quero ser avisado"}
                maxUsers={maxUsers}
              />

              <PriceCard
                name="Anual"
                price={yearlyPrice}
                period="por ano"
                note={`Equivale a ${yearlyPerMonth} por mês: você economiza ${yearlySavings} (2 meses grátis).`}
                highlight="Mais econômico"
                ctaHref={ctaHref}
                ctaLabel={signupOpen ? "Começar teste grátis" : "Quero ser avisado"}
                maxUsers={maxUsers}
              />
            </div>

            <ul className="mx-auto mt-10 flex max-w-4xl flex-col gap-3 text-sm text-muted-foreground sm:flex-row sm:justify-center sm:gap-8">
              {[
                `${trialDays} dias grátis, sem cartão`,
                "7 dias para desistir após o primeiro pagamento, com reembolso integral",
                "Cancele quando quiser, sem multa",
              ].map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2"
                >
                  <ShieldCheck className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ======================= DÚVIDAS ======================= */}
        <section
          id="duvidas"
          className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6"
        >
          <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">
            Perguntas frequentes
          </h2>

          <div className="mt-10 divide-y rounded-2xl border bg-card">
            {faq.map((item) => (
              <details
                key={item.question}
                className="group p-5"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {item.question}
                  <ChevronDown className="size-5 shrink-0 text-muted-foreground transition group-open:rotate-180" aria-hidden="true" />
                </summary>

                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* ======================= CHAMADA FINAL ======================= */}
        <section
          id="lista-de-espera"
          className="scroll-mt-20 px-4 pb-20 sm:px-6"
        >
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-slate-950 px-6 py-14 text-center text-white sm:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-32 left-1/2 size-[28rem] -translate-x-1/2 rounded-full bg-blue-600/25 blur-3xl"
            />

            <h2 className="relative mx-auto max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
              {signupOpen
                ? "Seu escritório organizado ainda esta semana"
                : "Entre na lista de espera"}
            </h2>

            <p className="relative mx-auto mt-4 max-w-xl text-lg text-slate-300">
              {signupOpen
                ? `Teste o LexFlow por ${trialDays} dias, com todos os recursos e sem cartão de crédito.`
                : "O cadastro de novos escritórios abre em breve. Deixe seu contato e avisaremos você."}
            </p>

            {signupOpen ? (
              <a
                href={ctaHref}
                className="relative mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-7 text-base font-semibold text-slate-950 transition hover:bg-slate-100"
              >
                {ctaLabel}
                <ArrowRight className="size-4" aria-hidden="true" />
              </a>
            ) : (
              <WaitlistForm captcha={waitlistCaptcha} />
            )}
          </div>
        </section>
      </main>

      {/* ======================= RODAPÉ ======================= */}
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2">
            <Scale className="size-4" aria-hidden="true" />
            <span>LexFlow · Gestão Jurídica</span>
          </div>

          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <a
              href={`mailto:${contactEmail}`}
              className="hover:text-foreground hover:underline"
            >
              {contactEmail}
            </a>

            <Link
              href="/termos"
              className="hover:text-foreground hover:underline"
            >
              Termos de Uso
            </Link>

            <Link
              href="/privacidade"
              className="hover:text-foreground hover:underline"
            >
              Política de Privacidade
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/* Ilustração do sistema, com dados fictícios. */
function ProductPreview() {
  const agenda = [
    { time: "Hoje", label: "Prazo · recurso administrativo", who: "Maria S.", tone: "bg-red-100 text-red-700", tag: "Vence hoje" },
    { time: "09:30", label: "Perícia médica", who: "Ana C.", tone: "bg-amber-100 text-amber-800", tag: "Perícia" },
    { time: "14:00", label: "Audiência de instrução", who: "João P.", tone: "bg-blue-100 text-blue-700", tag: "Audiência" },
  ];

  return (
    <figure className="relative">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white text-slate-900 shadow-2xl shadow-black/50">
        <div className="flex items-center gap-1.5 border-b bg-slate-50 px-4 py-3">
          <span className="size-2.5 rounded-full bg-red-300" />
          <span className="size-2.5 rounded-full bg-amber-300" />
          <span className="size-2.5 rounded-full bg-emerald-300" />
          <span className="ml-3 truncate text-xs text-slate-400">app.lexflowjuridico.com.br</span>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Agenda de hoje
            </p>

            <ul className="mt-3 space-y-2.5">
              {agenda.map((item) => (
                <li
                  key={item.label}
                  className="rounded-xl border p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500">{item.time}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.tone}`}>{item.tag}</span>
                  </div>

                  <p className="mt-1 text-sm font-semibold leading-snug">{item.label}</p>
                  <p className="text-xs text-slate-500">{item.who}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl bg-slate-950 p-4 text-white">
              <p className="text-xs text-slate-400">A receber no mês</p>
              <p className="mt-1 text-xl font-semibold">R$ 12.840,00</p>
              <p className="mt-2 flex items-center gap-1 text-[11px] text-emerald-300">
                <ReceiptText className="size-3" aria-hidden="true" />
                3 parcelas atrasadas para cobrar
              </p>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-slate-500">RPV liberada</p>
              <p className="mt-1 text-sm font-semibold">Honorários: R$ 3.420,00</p>
              <p className="text-xs text-slate-500">Cliente recebe: R$ 7.980,00</p>
            </div>

            <div className="rounded-xl border p-4">
              <p className="text-xs text-slate-500">Fila da equipe</p>
              <p className="mt-1 text-sm font-semibold">8 tarefas para hoje</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-3/5 rounded-full bg-blue-600" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <figcaption className="mt-3 text-center text-xs text-slate-500">
        Ilustração com dados fictícios
      </figcaption>
    </figure>
  );
}

function PriceCard({
  name,
  price,
  period,
  note,
  highlight,
  ctaHref,
  ctaLabel,
  maxUsers,
}: {
  name: string;
  price: string;
  period: string;
  note: string;
  highlight?: string;
  ctaHref: string;
  ctaLabel: string;
  maxUsers: number;
}) {
  return (
    <article
      className={`relative flex flex-col rounded-3xl border bg-card p-7 shadow-sm ${highlight ? "border-primary! ring-2 ring-primary/20" : ""}`}
    >
      {highlight ? (
        <span className="absolute -top-3 left-7 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
          {highlight}
        </span>
      ) : null}

      <h3 className="text-lg font-semibold">{name}</h3>

      <p className="mt-4">
        <span className="text-4xl font-semibold tracking-tight">{price}</span>
        <span className="text-muted-foreground"> {period}</span>
      </p>

      <p className="mt-2 text-sm text-muted-foreground">{note}</p>

      <ul className="mt-6 space-y-2.5 text-sm">
        {[
          `Até ${maxUsers} usuários, contando o proprietário`,
          "Todos os recursos, sem módulos extras",
          "Integração com o Google Agenda",
          "Dados armazenados no Brasil",
          "Suporte por e-mail",
          "Pix, boleto ou cartão de crédito",
        ].map((item) => (
          <li
            key={item}
            className="flex gap-2"
          >
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>

      <a
        href={ctaHref}
        className={`mt-8 inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold transition ${highlight ? "bg-primary text-primary-foreground hover:bg-primary/90" : "border hover:bg-muted"}`}
      >
        {ctaLabel}
      </a>
    </article>
  );
}
