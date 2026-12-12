/** Domain error with a user-facing (pt-BR) message. Never carries DB internals. */
export class DomainError extends Error {
  constructor(
    public readonly code:
      | "unauthenticated"
      | "not_found"
      | "event_full"
      | "event_closed"
      | "invalid_input"
      | "media_blocked"
      | "rate_limited"
      | "forbidden"
      | "places_unavailable"
      | "unexpected",
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

type PostgrestLikeError = { code?: string; message?: string } | null;

/** Maps Postgres/PostgREST errors raised by our triggers to DomainErrors. */
export function toDomainError(error: PostgrestLikeError, context: string): DomainError {
  const message = error?.message ?? "";
  if (message.includes("favorites_limit")) {
    return new DomainError("rate_limited", "Você já tem 20 quadras favoritas. Remova uma no Perfil para adicionar outra.");
  }
  if (message.includes("comment_rate_limited")) {
    return new DomainError("rate_limited", "Muitos recados seguidos. Espere um pouco para mandar outro.");
  }
  if (message.includes("follows_limit")) {
    return new DomainError("rate_limited", "Você já segue 500 jogadores. Deixe de seguir alguém para seguir outro.");
  }
  if (message.includes("own_comment")) {
    return new DomainError("invalid_input", "Você não pode denunciar o seu próprio recado.");
  }
  if (message.includes("comment_not_found")) {
    return new DomainError("not_found", "Esse recado já foi removido.");
  }
  if (message.includes("rate_limited")) {
    return new DomainError("rate_limited", "Calma aí! Você atingiu o limite diário. Tente de novo amanhã.");
  }
  if (message.includes("reporter_not_eligible")) {
    return new DomainError(
      "forbidden",
      "Para denunciar, confirme seu e-mail e espere 24h após criar a conta. Isso evita denúncias falsas.",
    );
  }
  if (message.includes("too_far_from_court")) {
    return new DomainError("invalid_input", "Você ainda não está na quadra (mais de 500 m). Faça o check-in quando chegar.");
  }
  if (message.includes("location_required")) {
    return new DomainError("invalid_input", "Ative a localização para fazer o check-in na quadra.");
  }
  if (message.includes("location_inaccurate")) {
    return new DomainError("invalid_input", "Sua localização está imprecisa. Vá para um lugar aberto e tente de novo.");
  }
  if (message.includes("not_going")) {
    return new DomainError("invalid_input", "Confirme presença no racha antes de fazer o check-in.");
  }
  if (message.includes("arrival_window_closed")) {
    return new DomainError("invalid_input", "O check-in na quadra abre 30 min antes do racha e vai até o fim do jogo.");
  }
  if (message.includes("attendance_window_closed")) {
    return new DomainError("invalid_input", "A presença pode ser marcada do início do racha até 48 h depois do fim.");
  }
  if (message.includes("cannot_mark_self")) {
    return new DomainError("invalid_input", "Você organiza esse racha: sua presença não é marcada.");
  }
  if (message.includes("player_not_confirmed")) {
    return new DomainError("invalid_input", "Esse jogador não estava confirmado no racha.");
  }
  if (message.includes("arrival_verified")) {
    return new DomainError("invalid_input", "Esse jogador fez check-in na quadra pelo GPS: a presença dele já está confirmada.");
  }
  if (message.includes("event_started")) {
    return new DomainError("event_closed", "O racha já começou: não dá mais para sair da lista.");
  }
  if (message.includes("invalid_status_change")) {
    return new DomainError("invalid_input", "Essa mudança de presença não é permitida.");
  }
  if (message.includes("event_cancelled")) {
    return new DomainError("event_closed", "Esse racha foi cancelado.");
  }
  if (message.includes("forbidden") || error?.code === "42501") {
    return new DomainError("forbidden", "Você não tem permissão para isso.");
  }
  if (message.includes("media_blocked")) {
    return new DomainError("media_blocked", "Essa foto foi removida após denúncias e não pode ser usada.");
  }
  if (message.includes("media_changed")) {
    return new DomainError("invalid_input", "Essa foto já foi trocada ou removida.");
  }
  if (message.includes("own_media")) {
    return new DomainError("invalid_input", "Você não pode denunciar a sua própria foto.");
  }
  if (message.includes("event_full")) return new DomainError("event_full", "Esse racha já está lotado.");
  if (message.includes("event_closed") || message.includes("event_not_found")) {
    return new DomainError("event_closed", "Esse racha já terminou.");
  }
  if (error?.code === "23514" || error?.code === "22P02") {
    return new DomainError("invalid_input", "Alguns dados estão inválidos.");
  }
  // PostgREST errors don't serialize well in the dev overlay: log the useful fields.
  console.error(`[${context}]`, { code: error?.code, message: error?.message });
  return new DomainError("unexpected", "Algo deu errado. Tente novamente.");
}
