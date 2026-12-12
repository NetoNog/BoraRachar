export const INVITE_COOKIE = "pickup_invite";
/** Matches profiles.invite_code (10 hex chars) and public.claim_referral. */
export const INVITE_CODE_PATTERN = /^[a-f0-9]{10}$/;

export function inviteUrl(siteUrl: string, code: string): string {
  return `${siteUrl.replace(/\/$/, "")}/convite/${code}`;
}
