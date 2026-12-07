import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCurrentProfile } from "@/services/auth.service";
import { EventForm } from "@/components/forms/event-form";

export const metadata = { title: "Criar racha" };

export default async function NewEventPage() {
  const profile = await getCurrentProfile();
  return (
    <main className="px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-16">
      <header className="mb-6 flex items-center gap-3">
        <Link href="/" aria-label="Voltar" className="grid size-11 place-items-center rounded-full bg-surface-2">
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-xl font-extrabold">Criar racha</h1>
          <p className="text-xs text-muted">Chame a galera pra quadra</p>
        </div>
      </header>
      <EventForm userId={profile!.id} defaultCity={profile?.city ?? null} defaultState={profile?.state ?? null} />
    </main>
  );
}
