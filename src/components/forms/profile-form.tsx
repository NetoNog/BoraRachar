"use client";

import { useActionState } from "react";
import { saveProfileAction } from "@/app/actions/profile";
import type { Profile } from "@/lib/database.types";
import { POSITION_LABELS, POSITIONS, SKILL_LABELS, SKILLS } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { CityPicker } from "@/components/location/city-picker";
import { AvatarUpload } from "@/components/forms/avatar-upload";
import { ChoiceGroup } from "@/components/forms/choice-group";

export function ProfileForm({ profile, submitLabel }: { profile: Profile; submitLabel: string }) {
  const [state, action, pending] = useActionState(saveProfileAction, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={action} className="space-y-6" noValidate>
      <AvatarUpload userId={profile.id} initialUrl={profile.avatar_url} name={profile.username} />

      <Field label="Apelido de quadra" htmlFor="username" error={errors?.username} hint="É assim que a galera vai te ver.">
        <Input
          id="username"
          name="username"
          defaultValue={profile.username ?? ""}
          placeholder="Ex: Mão de Seda"
          maxLength={24}
          autoComplete="nickname"
          aria-invalid={Boolean(errors?.username)}
          required
        />
      </Field>

      <CityPicker defaultState={profile.state} defaultCity={profile.city} errors={{ state: errors?.state, city: errors?.city }} />

      <ChoiceGroup
        name="position"
        label="Posição preferida"
        defaultValue={profile.position}
        options={POSITIONS.map((p) => ({ value: p, label: POSITION_LABELS[p] }))}
      />

      <ChoiceGroup
        name="skill_level"
        label="Nível de jogo"
        columns={3}
        defaultValue={profile.skill_level}
        options={SKILLS.map((s) => ({ value: s, label: SKILL_LABELS[s] }))}
      />

      {state && !state.ok ? (
        <p role="alert" className="rounded-2xl bg-red-500/10 p-3 text-sm font-medium text-red-500">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
