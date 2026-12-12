import { Bell, Flame, MapPin, Trophy } from "lucide-react";
import { LoginForm } from "@/components/forms/login-form";
import { Logo } from "@/components/brand/logo";

export const metadata = { title: "Entrar" };

const ERRORS: Record<string, string> = {
  oauth: "Não foi possível entrar com o Google.",
  callback: "O link expirou ou é inválido. Tente entrar novamente.",
};

/** Orbit illustration inspired by the reference onboarding screen. */
function HeroOrbit() {
  const chips = [
    { icon: Flame, className: "top-1 right-5", delay: "0s" },
    { icon: MapPin, className: "top-16 -left-2", delay: "0.6s" },
    { icon: Trophy, className: "bottom-6 -right-1", delay: "1.2s" },
    { icon: Bell, className: "-bottom-1 left-8", delay: "1.8s" },
  ];
  return (
    <>
      {/* Short screens (most phones) get the bare logo so the whole form fits without scrolling. */}
      <div className="relative mx-auto size-44 shrink-0 [@media(max-height:760px)]:hidden" aria-hidden>
        <div className="absolute inset-0 rounded-full border border-dashed border-line" />
        <div className="absolute inset-6 rounded-full bg-surface shadow-card" />
        <div className="absolute inset-12 rounded-full bg-brand-soft" />
        <div className="absolute inset-0 grid place-items-center">
          <Logo variant="wordmark" height={72} decorative priority className="drop-shadow-[0_16px_24px_rgb(249_115_22/0.35)]" />
        </div>
        {chips.map(({ icon: Icon, className, delay }) => (
          <span
            key={className}
            style={{ animationDelay: delay }}
            className={`absolute grid size-9 animate-bounce place-items-center rounded-xl bg-surface text-brand shadow-card [animation-duration:3s] ${className}`}
          >
            <Icon className="size-4" />
          </span>
        ))}
      </div>
      <div className="mx-auto hidden [@media(max-height:760px)]:block" aria-hidden>
        <Logo variant="wordmark" height={64} decorative priority />
      </div>
    </>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; deleted?: string; invite?: string; modo?: string }>;
}) {
  const { next, error, deleted, invite, modo } = await searchParams;
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+20px)]">
      <HeroOrbit />
      <h1 className="mt-5 mb-5 text-center text-2xl leading-tight font-extrabold [@media(max-height:760px)]:mt-3 [@media(max-height:760px)]:mb-4">
        Ache o próximo racha da sua cidade
      </h1>
      {deleted ? (
        <p role="status" className="mb-4 rounded-2xl bg-surface-2 p-3 text-center text-sm">
          Sua conta e seus dados foram excluídos. Valeu pelos rachas! 🏀
        </p>
      ) : invite ? (
        <p role="status" className="mb-4 rounded-2xl bg-brand-soft p-3 text-center text-sm font-semibold text-brand">
          Você foi convidado pra colar nos rachas! Crie sua conta para começar.
        </p>
      ) : null}
      <LoginForm
        next={safeNext}
        initialError={error ? ERRORS[error] : undefined}
        initialMode={(invite || modo === "cadastro") && !deleted ? "signup" : "signin"}
      />
    </main>
  );
}
