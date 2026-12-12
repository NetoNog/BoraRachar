import { z } from "zod";
import { BRAZIL_STATES, REMINDER_LEAD_OPTIONS } from "@/lib/domain";

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} precisa ter pelo menos ${min} caracteres`)
    .max(max, `${label} pode ter no máximo ${max} caracteres`);

const optionalNumber = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().finite().nullable(),
);

export const profileSchema = z.object({
  username: trimmed(2, 24, "Apelido").regex(/^[\p{L}\p{N}_. -]+$/u, "Use apenas letras, números, espaço, _ . -"),
  state: z.enum(BRAZIL_STATES, { message: "Selecione o estado" }),
  city: trimmed(2, 80, "Cidade"),
  position: z.enum(["point_guard", "wing", "center", "any"]),
  skill_level: z.enum(["casual", "intermediate", "competitive"]),
  avatar_url: z.url().nullable().optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

const eventFields = z.object({
  title: trimmed(3, 60, "Título"),
  rules: z.string().trim().max(1000, "Regras podem ter no máximo 1000 caracteres").optional().default(""),
  game_format: z.enum(["3x3", "4x4", "5x5", "21", "other"]),
  /** Recommended level; empty = open to everyone. */
  skill_level: z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    z.enum(["casual", "intermediate", "competitive"]).nullable(),
  ),
  starts_at: z.iso.datetime({ offset: true, message: "Data e horário inválidos" }),
  duration_minutes: z.coerce.number().int().min(15, "Mínimo de 15 min").max(720, "Máximo de 12h"),
  max_players: optionalNumber.pipe(
    z.number().int().min(2, "Mínimo de 2 vagas").max(100, "Máximo de 100 vagas").nullable(),
  ),
  location_name: trimmed(2, 80, "Nome da quadra"),
  address: trimmed(5, 200, "Endereço"),
  banner_url: z.preprocess((v) => (v === "" ? null : v), z.url().max(500).nullable().optional().default(null)),
  banner_consent: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()).optional().default(false),
  latitude: optionalNumber.pipe(z.number().min(-90).max(90).nullable()),
  longitude: optionalNumber.pipe(z.number().min(-180).max(180).nullable()),
  /** Checkbox "Racha privado": present = private, absent = public. */
  visibility: z.preprocess(
    (v) => (v === "private" || v === "on" ? "private" : "public"),
    z.enum(["public", "private"]),
  ),
});

type EventFields = z.infer<typeof eventFields>;

function withEventRules<T extends z.ZodType<EventFields>>(schema: T) {
  return schema
    .refine((e) => (e.latitude === null) === (e.longitude === null), {
      message: "Informe latitude e longitude juntas",
      path: ["latitude"],
    })
    .refine((e) => new Date(e.starts_at).getTime() > Date.now() - 5 * 60 * 1000, {
      message: "O racha precisa começar no futuro",
      path: ["starts_at"],
    });
}

/** Weekly series: 1 = single game, up to 8 consecutive weeks. */
export const MAX_REPEAT_WEEKS = 8;

export const eventSchema = withEventRules(
  eventFields
    .extend({
      state: z.enum(BRAZIL_STATES, { message: "Selecione o estado" }),
      city: trimmed(2, 80, "Cidade"),
      repeat_weeks: z.preprocess(
        (v) => (v === "" || v === undefined || v === null ? 1 : v),
        z.coerce.number().int().min(1).max(MAX_REPEAT_WEEKS),
      ),
    })
    .refine((e) => e.banner_url === null || e.banner_consent, {
      message: "Confirme que a foto respeita todos os jogadores",
      path: ["banner_consent"],
    }),
);
export type EventInput = z.infer<typeof eventSchema>;

/**
 * Editing keeps city/state (the feed key) fixed. Consent is only required
 * when the banner changes, which the action checks against the stored URL.
 */
export const eventUpdateSchema = withEventRules(eventFields);
export type EventUpdateInput = z.infer<typeof eventUpdateSchema>;

export const uuidSchema = z.uuid("Evento inválido");

export const reminderLeadSchema = z.coerce
  .number()
  .refine((v): v is (typeof REMINDER_LEAD_OPTIONS)[number] =>
    (REMINDER_LEAD_OPTIONS as readonly number[]).includes(v),
  );

export const pushSubscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(10), auth: z.string().min(8) }),
});

export const mediaReportSchema = z.object({
  target_type: z.enum(["event_banner", "avatar"]),
  target_id: z.uuid(),
  media_url: z.url().max(500),
  reason: z.enum(["offensive", "nudity", "violence", "hate", "other"]),
  details: z.string().trim().max(300, "Máximo de 300 caracteres").optional().transform((v) => v || null),
});
export type MediaReportInput = z.infer<typeof mediaReportSchema>;

export const COMMENT_MAX_LENGTH = 280;

export const commentSchema = z.object({
  event_id: z.uuid("Evento inválido"),
  body: z
    .string()
    .trim()
    .min(1, "Escreva um recado")
    .max(COMMENT_MAX_LENGTH, `Máximo de ${COMMENT_MAX_LENGTH} caracteres`),
});

export const commentReportSchema = z.object({
  comment_id: z.uuid(),
  reason: z.enum(["offensive", "nudity", "violence", "hate", "other"]),
});

/** Trims and lowercases before validating: mobile keyboards often append a space to suggested e-mails. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("E-mail inválido"));

export const passwordResetRequestSchema = z.object({ email: emailSchema });

/** Same bounds as sign-up: 8 minimum, 72 is the bcrypt input limit used by Supabase Auth. */
export const newPasswordSchema = z
  .object({
    password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(72, "A senha pode ter no máximo 72 caracteres"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "As senhas não conferem" });
