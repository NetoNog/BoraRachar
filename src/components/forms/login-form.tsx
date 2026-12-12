"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { signInWithGoogle, signInWithPassword, signUpWithPassword } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.9A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10l3.7-2.9Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9C6.7 7.3 9.1 5.4 12 5.4Z" />
    </svg>
  );
}

type Mode = "signin" | "signup";

export function LoginForm({
  next,
  initialError,
  initialMode = "signin",
}: {
  next: string;
  initialError?: string;
  /** Invited people are almost always new, so the invite link opens on "Criar conta". */
  initialMode?: Mode;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [signInState, signInAction, signingIn] = useActionState(signInWithPassword, null);
  const [signUpState, signUpAction, signingUp] = useActionState(signUpWithPassword, null);
  const state = mode === "signin" ? signInState : signUpState;
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const needsConfirmation = signUpState?.ok && signUpState.data.needsConfirmation;

  if (needsConfirmation && mode === "signup") {
    return (
      <div className="rounded-4xl bg-surface p-6 text-center shadow-card">
        <MailCheck className="mx-auto size-10 text-brand" />
        <h2 className="mt-3 text-lg font-bold">Confira seu e-mail</h2>
        <p className="mt-1 text-sm text-muted">Enviamos um link de confirmação. Depois é só voltar e entrar.</p>
        <Button variant="secondary" className="mt-5 w-full" onClick={() => setMode("signin")}>
          Já confirmei, entrar
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" variant="secondary" size="lg" className="w-full">
          <GoogleIcon /> Continuar com Google
        </Button>
      </form>

      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> ou entre com e-mail <span className="h-px flex-1 bg-line" />
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1" role="tablist">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "h-10 rounded-full text-sm font-semibold transition-colors",
              mode === m ? "bg-surface text-fg shadow-card" : "text-muted",
            )}
          >
            {m === "signin" ? "Entrar" : "Criar conta"}
          </button>
        ))}
      </div>

      <form action={mode === "signin" ? signInAction : signUpAction} className="space-y-3" noValidate>
        <input type="hidden" name="next" value={next} />
        <Field label="E-mail" htmlFor="email" error={errors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" aria-invalid={Boolean(errors?.email)} required />
        </Field>
        <Field label="Senha" htmlFor="password" error={errors?.password} hint={mode === "signup" ? "Mínimo de 8 caracteres" : undefined}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            placeholder="••••••••"
            aria-invalid={Boolean(errors?.password)}
            required
          />
        </Field>
        {mode === "signin" ? (
          <div className="-mt-1 text-right">
            <Link href="/login/esqueci" className="text-sm font-semibold text-brand hover:underline">
              Esqueci minha senha
            </Link>
          </div>
        ) : null}
        {(state && !state.ok) || initialError ? (
          <p role="alert" className="rounded-2xl bg-red-500/10 p-3 text-sm font-medium text-red-500">
            {state && !state.ok ? state.error : initialError}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" loading={signingIn || signingUp}>
          {mode === "signin" ? "Entrar" : "Criar minha conta"}
        </Button>
      </form>
    </div>
  );
}
