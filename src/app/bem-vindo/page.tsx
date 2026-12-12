import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Flame, MapPin, Smartphone, Star, Users } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ListVisual, ProgressVisual, ShareVisual } from "@/components/landing/act-visuals";
import { CourtLines } from "@/components/landing/court-lines";
import { DemoPhone } from "@/components/landing/demo-phone";
import { cn } from "@/lib/cn";

// Served at "/" for signed-out visitors (rewritten by the proxy).
export const metadata: Metadata = {
  title: { absolute: "Bora Rachar — Chamou, fechou, jogou." },
  description:
    "O app dos rachas de basquete da sua cidade. Ache um jogo perto, monte o seu, feche a lista e chegue na quadra. Grátis.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Bora Rachar — Chamou, fechou, jogou.",
    description: "Ache um racha de basquete perto, monte o seu e feche a lista sem bagunça no grupo.",
    type: "website",
    locale: "pt_BR",
  },
};

const SIGNUP = "/login?modo=cadastro";

const ACTS = [
  {
    word: "Chamou,",
    title: "Monte o racha em um minuto",
    text: "Escolha a quadra, o horário, o formato (3x3, 5x5, 21…) e o nível do jogo. Se é toda semana, ele se repete sozinho. Mande o link no grupo: a prévia já mostra quando, onde e quantos vão. Turma fechada? Deixe o racha privado e só entra quem tem o link.",
    Visual: ShareVisual,
  },
  {
    word: "fechou,",
    title: "A lista se organiza sozinha",
    text: "Cada um confirma com um toque, até o limite de vagas. Lotou, entra na lista de espera, e se alguém sai o próximo é avisado na hora. Lembrete antes do jogo, previsão do tempo e rota até a quadra ficam no mesmo lugar.",
    Visual: ListVisual,
  },
  {
    word: "jogou.",
    title: "Quem aparece, sobe",
    text: "Na quadra, o “Cheguei!” confirma sua presença pela localização. Cada jogo vale XP, nível, conquistas e lugar no ranking da cidade. E o perfil mostra a palavra de cada jogador: quem nunca fura e quem deixa o time na mão.",
    Visual: ProgressVisual,
  },
] as const;

const DISCOVER = [
  { icon: MapPin, title: "Rachas da sua cidade", text: "Feed e mapa com os jogos dos próximos 7 dias perto de você." },
  { icon: Star, title: "Sua quadra favorita", text: "Salve as quadras onde você joga e seja avisado quando marcarem racha nelas." },
  { icon: Users, title: "Siga a galera", text: "Veja quando seus parceiros confirmam presença e cole junto." },
  { icon: Flame, title: "Hype e mural", text: "Dê hype, comente e combine os detalhes no mural de cada racha." },
] as const;

function Cta({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row", className)}>
      <Link
        href={SIGNUP}
        className={cn(
          "grid h-14 place-items-center rounded-full bg-brand px-7 text-base font-bold text-brand-fg shadow-[0_14px_30px_-12px_var(--brand)] transition-colors hover:bg-brand-strong",
        )}
      >
        Criar conta grátis
      </Link>
      <Link
        href="/login"
        className={cn(
          "grid h-14 place-items-center rounded-full border border-line bg-surface px-7 text-base font-semibold transition-colors hover:bg-surface-2",
        )}
      >
        Já tenho conta
      </Link>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="overflow-x-clip">
      <header className="pt-safe sticky top-0 z-20 bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="Bora Rachar, início">
            <Logo variant="wordmark" height={40} decorative priority />
          </Link>
          <nav className="flex items-center gap-2 text-sm font-semibold">
            <Link href="/login" className="rounded-full px-4 py-2.5 hover:bg-surface">
              Entrar
            </Link>
            <Link href={SIGNUP} className="hidden rounded-full bg-brand px-4 py-2.5 text-brand-fg sm:block">
              Criar conta
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative mx-auto grid max-w-6xl gap-14 px-5 pt-8 pb-20 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pt-16 lg:pb-28">
          <CourtLines className="absolute -top-10 left-1/2 w-[640px] -translate-x-1/2 text-fg/[0.06] lg:left-auto lg:right-[-80px] lg:translate-x-0 lg:w-[760px]" />

          <div className="relative">
            <h1 className="font-display-tight text-[clamp(4.25rem,21vw,8.5rem)] leading-[0.86]">
              <span className="block">Chamou,</span>
              <span className="block">fechou,</span>
              <span className="block text-brand">jogou.</span>
            </h1>
            <p className="mt-8 max-w-md text-lg leading-relaxed text-muted">
              O app dos rachas de basquete da sua cidade. Ache um jogo perto, monte o seu e feche a lista sem bagunça no
              grupo.
            </p>
            <Cta className="mt-8 max-w-md sm:max-w-none" />
          </div>

          <div className="relative flex justify-center">
            <DemoPhone />
          </div>
        </section>

        {/* The slogan is the flow: three steps, in order. */}
        <section aria-labelledby="como-funciona" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
            <h2 id="como-funciona" className="max-w-xl text-3xl leading-tight font-extrabold sm:text-4xl">
              Do convite à quadra, sem planilha e sem “quem vai?” no grupo.
            </h2>

            <ol className="relative mt-14 grid gap-14 lg:grid-cols-3 lg:gap-10">
              {/* Court line joining the three steps: vertical on phones, horizontal on desktop. */}
              <span aria-hidden className="absolute top-4 bottom-4 left-4 w-px bg-line lg:top-4 lg:right-0 lg:bottom-auto lg:left-0 lg:h-px lg:w-full" />
              {ACTS.map(({ word, title, text, Visual }, index) => (
                <li key={word} className="relative pl-14 lg:pt-14 lg:pl-0">
                  <span
                    aria-hidden
                    className="absolute top-0 left-0 grid size-8 place-items-center rounded-full bg-brand text-sm font-extrabold text-brand-fg ring-8 ring-bg"
                  >
                    {index + 1}
                  </span>
                  <p className="font-display-tight text-5xl leading-none text-brand">{word}</p>
                  <h3 className="mt-3 text-xl font-extrabold">{title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{text}</p>
                  <div className="mt-6 max-w-sm">
                    <Visual />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* For people looking for a game, not organizing one. */}
        <section aria-labelledby="ache-um-jogo" className="bg-surface">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_1.4fr] lg:py-24">
            <div>
              <h2 id="ache-um-jogo" className="text-3xl leading-tight font-extrabold sm:text-4xl">
                Sem racha marcado? Ache um perto.
              </h2>
              <p className="mt-4 max-w-sm leading-relaxed text-muted">
                Não precisa organizar nada para jogar. Abra o app, veja o que tem na sua cidade e confirme presença.
              </p>
            </div>
            <ul className="grid gap-x-10 sm:grid-cols-2">
              {DISCOVER.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4 border-t border-line py-6">
                  <Icon className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden />
                  <div>
                    <h3 className="font-bold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Installable PWA */}
        <section aria-labelledby="vira-app" className="mx-auto max-w-6xl px-5 py-20 lg:py-24">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 id="vira-app" className="text-3xl leading-tight font-extrabold sm:text-4xl">
                Vira app no seu celular.
              </h2>
              <p className="mt-4 max-w-md leading-relaxed text-muted">
                Não precisa baixar nada da loja. Abra no navegador, toque em “Adicionar à tela inicial” e o Bora Rachar
                fica junto dos seus apps.
              </p>
            </div>
            <ul className="space-y-3">
              <li className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3.5">
                <Smartphone className="size-5 shrink-0 text-brand" aria-hidden />
                Abre em tela cheia, leve e rápido, até com sinal fraco
              </li>
              <li className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3.5">
                <Bell className="size-5 shrink-0 text-brand" aria-hidden />
                Avisa racha novo, vaga aberta e a hora de sair de casa
              </li>
            </ul>
          </div>
        </section>

        {/* Closing call */}
        <section className="relative overflow-hidden border-t border-line">
          <CourtLines className="absolute -bottom-40 left-1/2 w-[560px] -translate-x-1/2 rotate-180 text-fg/[0.06]" />
          <div className="relative mx-auto max-w-2xl px-5 py-24 text-center">
            <h2 className="font-display-tight text-[clamp(3rem,13vw,5.5rem)] leading-[0.9]">A quadra tá esperando.</h2>
            <p className="mx-auto mt-5 max-w-md text-muted">Crie sua conta em segundos com e-mail ou Google. É grátis.</p>
            <Cta className="mt-8 justify-center" />
          </div>
        </section>
      </main>

      <footer className="border-t border-line pb-safe">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-8 text-sm text-muted sm:flex-row">
          <Logo variant="wordmark" height={32} decorative />
          <p>Chamou, fechou, jogou. © Bora Rachar</p>
        </div>
      </footer>
    </div>
  );
}
