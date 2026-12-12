"use client";

import { useActionState, useState } from "react";
import { deleteAccountAction } from "@/app/actions/account";
import { DELETE_CONFIRMATION } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  const [typed, setTyped] = useState("");
  const error = state && !state.ok ? (state.fieldErrors?.confirmation ?? state.error) : undefined;

  return (
    <form action={action} className="space-y-3">
      <Field label={`Digite ${DELETE_CONFIRMATION} para confirmar`} htmlFor="confirmation" error={error}>
        <Input
          id="confirmation"
          name="confirmation"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={Boolean(error)}
        />
      </Field>
      <Button
        type="submit"
        variant="outline"
        className="w-full border-red-500/40 text-red-500 hover:bg-red-500/10"
        disabled={typed !== DELETE_CONFIRMATION}
        loading={pending}
      >
        Excluir minha conta para sempre
      </Button>
    </form>
  );
}
