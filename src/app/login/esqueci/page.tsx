import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ForgotPasswordForm } from "@/components/forms/forgot-password-form";

export const metadata = { title: "Esqueci minha senha" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-[calc(env(safe-area-inset-top)+20px)] pb-10">
      <Link
        href="/login"
        aria-label="Voltar para o login"
        className="grid size-11 place-items-center rounded-full border border-line bg-surface shadow-card"
      >
        <ArrowLeft className="size-5" />
      </Link>
      <div className="mt-8 mb-8 text-center">
        <Logo variant="wordmark" height={72} decorative />
        <h1 className="mt-6 text-2xl font-extrabold text-balance">Esqueceu a senha?</h1>
        <p className="mt-2 text-sm text-muted text-balance">
          Digite o e-mail da sua conta e enviamos um link para você criar uma nova.
        </p>
      </div>
      <ForgotPasswordForm />
    </main>
  );
}
