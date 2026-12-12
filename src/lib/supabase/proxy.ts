import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";

// "/api" routes authenticate themselves (cron Bearer secret, session check) and
// must answer with status codes, not a redirect to the login page.
const PUBLIC_PATHS = ["/login", "/auth", "/offline", "/r", "/api", "/convite", "/bem-vindo"];
/** Landing page shown at "/" to signed-out visitors. */
const LANDING_PATH = "/bem-vindo";

/** Refreshes the auth session cookie and gates private routes. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(publicEnv.supabaseUrl(), publicEnv.supabaseKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims validates the JWT signature; do not run code between client creation and this call.
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims?.sub);
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Server Action POSTs must reach the action: a redirect here hands the client an HTML page
  // instead of an RSC payload ("An unexpected response was received from the server").
  // Actions authenticate themselves (requireUserId + RLS), so only navigations are gated.
  if (request.headers.has("next-action")) return response;

  // Signed-out visitors get the landing page at "/" (the URL stays "/"); deep links still go to login.
  if (!isAuthenticated && pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = LANDING_PATH;
    return withCookies(NextResponse.rewrite(url, { request }), response);
  }

  if (!isAuthenticated && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  if (isAuthenticated && (pathname === "/login" || pathname === LANDING_PATH)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

/** Carries the refreshed auth cookies over to a response built after the session check. */
function withCookies(target: NextResponse, source: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}
