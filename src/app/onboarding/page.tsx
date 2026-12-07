import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getCurrentProfile } from "@/services/auth.service";
import { ProfileForm } from "@/components/forms/profile-form";

export const metadata = { title: "Seu perfil" };

export default async function OnboardingPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const editing = profile.onboarding_completed;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-6 pt-[calc(env(safe-area-inset-top)+20px)] pb-12">
      {editing ? (
        <Link href="/profile" className="mb-4 inline-grid size-10 place-items-center rounded-full bg-surface-2" aria-label="Voltar">
          <ArrowLeft className="size-5" />
        </Link>
      ) : (
        <p className="mb-2 text-xs font-bold tracking-wider text-brand uppercase">Passo 1 de 2</p>
      )}
      <h1 className="text-2xl font-extrabold">{editing ? "Editar perfil" : "Monte seu perfil de quadra"}</h1>
      <p className="mt-1 mb-8 text-sm text-muted">
        {editing ? "Atualize seus dados de jogador." : "Sua cidade define quais rachas aparecem no seu feed."}
      </p>
      <ProfileForm profile={profile} submitLabel={editing ? "Salvar alterações" : "Continuar"} />
    </main>
  );
}
