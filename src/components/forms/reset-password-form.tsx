"use client";

import { useActionState } from "react";
import { updatePassword } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Nova senha" htmlFor="password" error={errors?.password} hint="Mínimo de 8 caracteres">
        <Input id="password" type="password" name="password" autoComplete="new-password" aria-invalid={Boolean(errors?.password)} required />
      </Field>
      <Field label="Repita a nova senha" htmlFor="confirm" error={errors?.confirm}>
        <Input id="confirm" type="password" name="confirm" autoComplete="new-password" aria-invalid={Boolean(errors?.confirm)} required />
      </Field>
      {state && !state.ok && !errors ? (
        <p role="alert" className="rounded-2xl bg-red-500/10 p-3 text-sm font-medium text-red-500">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        Salvar nova senha
      </Button>
    </form>
  );
}
