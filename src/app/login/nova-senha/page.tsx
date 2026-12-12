import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ResetPasswordForm } from "@/components/forms/reset-password-form";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Nova senha" };

/** Landing page of the reset e-mail: /auth/callback has already turned the link into a session. */
export default async function NewPasswordPage() {
  const supabase = await getSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[calc(env(safe-area-inset-top)+48px)] pb-10">
      <div className="mb-8 text-center">
        <Logo variant="wordmark" height={72} decorative />
        <h1 className="mt-6 text-2xl font-extrabold text-balance">Crie uma nova senha</h1>
        {data.user?.email ? <p className="mt-2 text-sm text-muted">Para a conta {data.user.email}</p> : null}
      </div>
      {data.user ? (
        <ResetPasswordForm />
      ) : (
        <div className="rounded-4xl bg-surface p-6 text-center shadow-card" role="alert">
          <h2 className="text-lg font-bold">Link expirado ou inválido</h2>
          <p className="mt-1 text-sm text-muted">Os links de redefinição valem por 1 hora e só podem ser usados uma vez.</p>
          <Link
            href="/login/esqueci"
            className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-brand text-[15px] font-semibold text-brand-fg"
          >
            Pedir um novo link
          </Link>
        </div>
      )}
    </main>
  );
}
