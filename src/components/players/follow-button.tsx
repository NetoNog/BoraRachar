"use client";

import { useState, useTransition } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { setFollowingAction } from "@/app/actions/social";
import { ensurePush } from "@/components/pwa/ensure-push";
import { Button } from "@/components/ui/button";

export function FollowButton({
  playerId,
  playerName,
  initialFollowing,
}: {
  playerId: string;
  playerName: string;
  initialFollowing: boolean;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !following;
    startTransition(async () => {
      const result = await setFollowingAction({ player_id: playerId, follow: next });
      if (!result.ok) return void toast.error(result.error);
      setFollowing(next);
      if (!next) return;
      const push = await ensurePush();
      toast.success(
        push
          ? `Você vai ser avisado quando ${playerName} confirmar presença num racha.`
          : `Seguindo ${playerName}! Ative as notificações para receber os avisos.`,
      );
    });
  }

  return (
    <Button variant={following ? "outline" : "primary"} className="w-full" loading={pending} onClick={toggle} aria-pressed={following}>
      {following ? <UserCheck className="size-4" /> : <UserPlus className="size-4" />}
      {following ? "Seguindo" : "Seguir"}
    </Button>
  );
}
