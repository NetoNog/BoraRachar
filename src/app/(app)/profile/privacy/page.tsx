import Link from "next/link";
import { ArrowLeft, Download, ShieldCheck, Trash2 } from "lucide-react";
import { getCurrentProfile } from "@/services/auth.service";
import { PrivacyToggles } from "@/components/account/privacy-toggles";
import { DeleteAccountForm } from "@/components/account/delete-account-form";

export const metadata = { title: "Privacidade e dados" };

export default async function PrivacyPage() {
  const profile = (await getCurrentProfile())!;

  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-28">
      <Link href="/profile" aria-label="Voltar" className="grid size-11 place-items-center rounded-full border border-line bg-surface shadow-card">
        <ArrowLeft className="size-5" />
      </Link>
      <h1 className="mt-5 flex items-center gap-2 text-2xl font-extrabold">
        <ShieldCheck className="size-6 text-brand" /> Privacidade e dados
      </h1>

      <section className="mt-6" aria-labelledby="privacy-title">
        <h2 id="privacy-title" className="mb-3 font-bold">
          Privacidade
        </h2>
        <PrivacyToggles initial={{ hide_from_ranking: profile.hide_from_ranking, hide_follows: profile.hide_follows }} />
      </section>

      <section className="mt-8" aria-labelledby="export-title">
        <h2 id="export-title" className="mb-1 font-bold">
          Baixar meus dados
        </h2>
        <p className="mb-3 text-sm text-muted">
          Um arquivo com tudo o que o Bora Rachar guarda sobre você: perfil, rachas, presenças, recados, seguidores, XP e fotos.
        </p>
        <a
          href="/api/me/export"
          download
          className="flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface font-semibold"
        >
          <Download className="size-4" /> Baixar meus dados (.json)
        </a>
      </section>

      <section className="mt-8 rounded-3xl border border-red-500/30 bg-red-500/5 p-4" aria-labelledby="delete-title">
        <h2 id="delete-title" className="flex items-center gap-2 font-bold text-red-500">
          <Trash2 className="size-4" /> Excluir conta
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted">
          Apaga sua conta, seu perfil, seus rachas (os jogadores confirmados perdem o racha), presenças, recados, seguidores,
          XP, conquistas e fotos. Não dá para desfazer. Se quiser, baixe seus dados antes.
        </p>
        <DeleteAccountForm />
      </section>
    </main>
  );
}
