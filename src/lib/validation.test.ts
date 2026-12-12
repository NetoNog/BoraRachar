import { describe, expect, it } from "vitest";
import {
  emailSchema,
  eventSchema,
  eventUpdateSchema,
  mediaReportSchema,
  newPasswordSchema,
  passwordResetRequestSchema,
  profileSchema,
  pushSubscriptionSchema,
  reminderLeadSchema,
} from "@/lib/validation";

const inOneHour = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

const validEvent = () => ({
  title: "Jogo dos Amigos",
  rules: "21 pontos, ganha fica",
  game_format: "3x3",
  starts_at: inOneHour(),
  duration_minutes: "120",
  max_players: "",
  state: "SP",
  city: "São Paulo",
  location_name: "Praça Roosevelt",
  address: "Praça Roosevelt, Consolação",
  latitude: "",
  longitude: "",
});

describe("eventSchema", () => {
  it("accepts a valid form payload and coerces numbers", () => {
    const result = eventSchema.parse(validEvent());
    expect(result.duration_minutes).toBe(120);
    expect(result.max_players).toBeNull();
    expect(result.latitude).toBeNull();
  });

  it("rejects games in the past", () => {
    const result = eventSchema.safeParse({ ...validEvent(), starts_at: "2020-01-01T10:00:00.000Z" });
    expect(result.success).toBe(false);
  });

  it("requires latitude and longitude together", () => {
    const result = eventSchema.safeParse({ ...validEvent(), latitude: "-23.5" });
    expect(result.success).toBe(false);
  });

  it("rejects out-of-range coordinates and capacity", () => {
    expect(eventSchema.safeParse({ ...validEvent(), latitude: "120", longitude: "0" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...validEvent(), max_players: "1" }).success).toBe(false);
  });

  it("treats an empty banner as no banner", () => {
    const result = eventSchema.parse({ ...validEvent(), banner_url: "" });
    expect(result.banner_url).toBeNull();
  });

  it("requires consent when a banner is attached", () => {
    const banner = "https://abc.supabase.co/storage/v1/object/public/event-banners/u/1.webp";
    const withoutConsent = eventSchema.safeParse({ ...validEvent(), banner_url: banner });
    expect(withoutConsent.success).toBe(false);
    expect(withoutConsent.error?.issues[0]?.path).toEqual(["banner_consent"]);
    expect(eventSchema.safeParse({ ...validEvent(), banner_url: banner, banner_consent: "on" }).success).toBe(true);
  });

  it("rejects unknown states and formats", () => {
    expect(eventSchema.safeParse({ ...validEvent(), state: "XX" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...validEvent(), game_format: "1x1" }).success).toBe(false);
  });

  it("is public unless the private checkbox is sent", () => {
    expect(eventSchema.parse(validEvent()).visibility).toBe("public");
    expect(eventSchema.parse({ ...validEvent(), visibility: "private" }).visibility).toBe("private");
    expect(eventSchema.parse({ ...validEvent(), visibility: "anything" }).visibility).toBe("public");
  });

  it("keeps a private game private when it is edited with the box still checked", () => {
    expect(eventUpdateSchema.parse({ ...validEvent(), visibility: "private" }).visibility).toBe("private");
  });
});

describe("profileSchema", () => {
  const valid = { username: "Mão de Seda", state: "RJ", city: "Niterói", position: "wing", skill_level: "casual" };

  it("accepts accented nicknames", () => {
    expect(profileSchema.parse(valid).username).toBe("Mão de Seda");
  });

  it("requires city and state", () => {
    expect(profileSchema.safeParse({ ...valid, city: "" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...valid, state: "" }).success).toBe(false);
  });

  it("rejects unsafe characters in the nickname", () => {
    expect(profileSchema.safeParse({ ...valid, username: "<script>" }).success).toBe(false);
  });
});

describe("reminderLeadSchema", () => {
  it("only allows the supported lead times", () => {
    expect(reminderLeadSchema.safeParse(60).success).toBe(true);
    expect(reminderLeadSchema.safeParse(45).success).toBe(false);
  });
});

describe("pushSubscriptionSchema", () => {
  it("requires an https endpoint and keys", () => {
    const ok = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BNcRdreALRFX", auth: "tBHItJI5svbpez" } };
    expect(pushSubscriptionSchema.safeParse(ok).success).toBe(true);
    expect(pushSubscriptionSchema.safeParse({ ...ok, endpoint: "http://evil.test" }).success).toBe(false);
  });
});

describe("mediaReportSchema", () => {
  const valid = {
    target_type: "event_banner",
    target_id: "11111111-1111-4111-8111-111111111111",
    media_url: "https://abc.supabase.co/storage/v1/object/public/event-banners/u/1.webp",
    reason: "offensive",
  };

  it("accepts a report and normalizes empty details", () => {
    expect(mediaReportSchema.parse({ ...valid, details: "  " }).details).toBeNull();
  });

  it("rejects unknown targets and reasons", () => {
    expect(mediaReportSchema.safeParse({ ...valid, target_type: "event" }).success).toBe(false);
    expect(mediaReportSchema.safeParse({ ...valid, reason: "spam" }).success).toBe(false);
  });
});

describe("weekly series / editing", () => {
  it("defaults to a single game and caps the series at 8 weeks", () => {
    expect(eventSchema.parse(validEvent()).repeat_weeks).toBe(1);
    expect(eventSchema.parse({ ...validEvent(), repeat_weeks: "4" }).repeat_weeks).toBe(4);
    expect(eventSchema.safeParse({ ...validEvent(), repeat_weeks: "9" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...validEvent(), repeat_weeks: "0" }).success).toBe(false);
  });

  it("does not accept city/state changes when editing", () => {
    const parsed = eventUpdateSchema.parse({ ...validEvent(), city: "Outra", state: "RJ" });
    expect(parsed).not.toHaveProperty("city");
    expect(parsed).not.toHaveProperty("state");
  });

  it("still enforces the event rules when editing", () => {
    expect(eventUpdateSchema.safeParse({ ...validEvent(), starts_at: "2020-01-01T10:00:00.000Z" }).success).toBe(false);
  });
});

describe("passwordResetRequestSchema", () => {
  it("normalizes the e-mail", () => {
    expect(passwordResetRequestSchema.parse({ email: "  Voce@Email.com " }).email).toBe("voce@email.com");
  });

  it("rejects an invalid e-mail", () => {
    expect(passwordResetRequestSchema.safeParse({ email: "nao-e-email" }).success).toBe(false);
  });
});

describe("newPasswordSchema", () => {
  it("accepts matching passwords within bounds", () => {
    expect(newPasswordSchema.safeParse({ password: "segredo123", confirm: "segredo123" }).success).toBe(true);
  });

  it("flags the confirmation when passwords differ", () => {
    const result = newPasswordSchema.safeParse({ password: "segredo123", confirm: "segredo124" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["confirm"]);
  });

  it("rejects passwords shorter than 8 or longer than 72 characters", () => {
    expect(newPasswordSchema.safeParse({ password: "curta", confirm: "curta" }).success).toBe(false);
    const long = "a".repeat(73);
    expect(newPasswordSchema.safeParse({ password: long, confirm: long }).success).toBe(false);
  });
});

describe("emailSchema", () => {
  it("accepts an e-mail with the trailing space mobile keyboards add", () => {
    expect(emailSchema.parse("Joao@Email.com ")).toBe("joao@email.com");
  });
});
