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
  console.error(`[${context}]`, error);
  return new DomainError("unexpected", "Algo deu errado. Tente novamente.");
}
