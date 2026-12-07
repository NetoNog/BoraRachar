import { describe, expect, it } from "vitest";
import { isOwnStorageUrl } from "@/lib/storage";

const SUPABASE = "https://abc.supabase.co";
const USER = "11111111-1111-4111-8111-111111111111";
const base = `${SUPABASE}/storage/v1/object/public/event-banners/${USER}`;

describe("isOwnStorageUrl", () => {
  it("accepts a file in the user's own folder", () => {
    expect(isOwnStorageUrl(`${base}/1733600000000.webp`, "event-banners", USER, SUPABASE)).toBe(true);
  });

  it("rejects another user's folder, another bucket or another host", () => {
    const other = "22222222-2222-4222-8222-222222222222";
    expect(isOwnStorageUrl(`${SUPABASE}/storage/v1/object/public/event-banners/${other}/a.webp`, "event-banners", USER, SUPABASE)).toBe(false);
    expect(isOwnStorageUrl(`${SUPABASE}/storage/v1/object/public/avatars/${USER}/a.webp`, "event-banners", USER, SUPABASE)).toBe(false);
    expect(isOwnStorageUrl(`https://evil.test/storage/v1/object/public/event-banners/${USER}/a.webp`, "event-banners", USER, SUPABASE)).toBe(false);
  });

  it("rejects traversal, nested paths and query strings", () => {
    expect(isOwnStorageUrl(`${base}/../x/a.webp`, "event-banners", USER, SUPABASE)).toBe(false);
    expect(isOwnStorageUrl(`${base}/sub/a.webp`, "event-banners", USER, SUPABASE)).toBe(false);
    expect(isOwnStorageUrl(`${base}/a.webp?x=1`, "event-banners", USER, SUPABASE)).toBe(false);
  });
});
