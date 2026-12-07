import { Bell, Flame, MapPin, Trophy } from "lucide-react";
import { LoginForm } from "@/components/forms/login-form";

export const metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  oauth: "Não foi possível entrar com o Google.",
  callback: "O link expirou ou é inválido. Tente entrar novamente.",
};

/** Orbit illustration inspired by the reference onboarding screen. */
function HeroOrbit() {
  const chips = [
    { icon: Flame, className: "top-4 right-10", delay: "0s" },
    { icon: MapPin, className: "top-24 -left-1", delay: "0.6s" },
    { icon: Trophy, className: "bottom-10 right-0", delay: "1.2s" },
    { icon: Bell, className: "bottom-2 left-12", delay: "1.8s" },
  ];
  return (
    <div className="relative mx-auto size-60" aria-hidden>
      <div className="absolute inset-0 rounded-full border border-dashed border-line" />
      <div className="absolute inset-8 rounded-full bg-surface shadow-card" />
      <div className="absolute inset-16 rounded-full bg-brand-soft" />
      <div className="absolute inset-0 grid place-items-center">
        <span className="grid size-16 place-items-center rounded-3xl bg-brand text-3xl shadow-[0_16px_34px_-12px_var(--brand)]">
          🏀
        </span>
      </div>
      {chips.map(({ icon: Icon, className, delay }) => (
        <span
          key={className}
          style={{ animationDelay: delay }}
          className={`absolute grid size-11 animate-bounce place-items-center rounded-2xl bg-surface text-brand shadow-card [animation-duration:3s] ${className}`}
        >
          <Icon className="size-5" />
        </span>
      ))}
    </div>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[calc(env(safe-area-inset-top)+32px)] pb-10">
      <HeroOrbit />
      <div className="mt-8 mb-8 text-center">
        <h1 className="text-[28px] leading-tight font-extrabold">
          Ache o próximo <span className="text-brand">racha da sua cidade</span>
        </h1>
        <p className="mt-3 text-sm text-muted">Crie jogos, chame a galera, dê hype e chegue na quadra com a rota pronta.</p>
      </div>
      <LoginForm next={safeNext} initialError={error ? ERRORS[error] : undefined} />
    </main>
  );
}
