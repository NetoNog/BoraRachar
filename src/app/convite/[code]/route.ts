import { NextResponse, type NextRequest } from "next/server";
import { INVITE_CODE_PATTERN, INVITE_COOKIE } from "@/lib/invite";

/** Invite link: remembers the code for 30 days and sends the friend to sign up. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const response = NextResponse.redirect(new URL("/login?invite=1", request.url));
  if (INVITE_CODE_PATTERN.test(code)) {
    response.cookies.set(INVITE_COOKIE, code, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    });
  }
  return response;
}
