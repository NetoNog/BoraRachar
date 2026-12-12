"use client";

import { useActionState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { requestPasswordReset } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  if (state?.ok) {
    return (
      <div className="rounded-4xl bg-surface p-6 text-center shadow-card" role="status">
        <MailCheck className="mx-auto size-10 text-brand" />
        <h2 className="mt-3 text-lg font-bold">Confira seu e-mail</h2>
        <p className="mt-1 text-sm text-muted">
          Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Ele vale por 1 hora.
        </p>
        <Link
          href="/login"
          className="mt-5 flex h-12 w-full items-center justify-center rounded-full bg-surface-2 text-[15px] font-semibold hover:bg-surface-3"
        >
          Voltar para o login
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="E-mail da conta" htmlFor="email" error={errors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="voce@email.com"
          aria-invalid={Boolean(errors?.email)}
          required
        />
      </Field>
      {state && !state.ok && !errors ? (
        <p role="alert" className="rounded-2xl bg-red-500/10 p-3 text-sm font-medium text-red-500">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Enviar link
      </Button>
    </form>
  );
}
