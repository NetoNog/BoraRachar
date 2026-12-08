import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileInput } from "@/lib/validation";
import { DomainError, toDomainError } from "@/services/errors";

export async function saveProfile(userId: string, input: ProfileInput): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      username: input.username,
      city: input.city,
      state: input.state,
      position: input.position,
      skill_level: input.skill_level,
      ...(input.avatar_url !== undefined ? { avatar_url: input.avatar_url } : {}),
      onboarding_completed: true,
    })
    .eq("id", userId);

  if (error?.code === "23505") {
    throw new DomainError("invalid_input", "Esse apelido já está em uso. Escolha outro.");
  }
  if (error) throw toDomainError(error, "saveProfile");
}

export async function markTourCompleted(userId: string): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("profiles").update({ tour_completed: true }).eq("id", userId);
  if (error) throw toDomainError(error, "markTourCompleted");
}

export async function setNewEventAlerts(userId: string, enabled: boolean): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase.from("profiles").update({ notify_new_events: enabled }).eq("id", userId);
  if (error) throw toDomainError(error, "setNewEventAlerts");
}
