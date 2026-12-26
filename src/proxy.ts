import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE } from "@/lib/locale";

/**
 * Two jobs, both only on the routes in `config`:
 *  - /ne and /ne/... : the Nepali version of a page. The address is rewritten to the same page as the
 *    English one, with a request header saying "this is Nepali" (src/i18n.ts reads it). English
 *    addresses never change — they are never redirected.
 *  - /admin/... : the sign-in check.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // ---- Nepali addresses ----------------------------------------------------------------
  if (pathname === "/ne" || pathname.startsWith("/ne/")) {
    const english = pathname.replace(/^\/ne(?=\/|$)/, "") || "/";
    // Admin has one address and one language; /ne/admin is not a page.
    if (english === "/admin" || english.startsWith("/admin/")) {
      const to = req.nextUrl.clone();
      to.pathname = english;
      return NextResponse.redirect(to);
    }
    const headers = new Headers(req.headers);
    headers.set("x-locale", "ne");
    const url = req.nextUrl.clone();
    url.pathname = english;
    const res = NextResponse.rewrite(url, { request: { headers } });
    // Someone who arrived on a Nepali address keeps Nepali as they browse on, whichever address they tap next.
    res.cookies.set(LOCALE_COOKIE, "ne", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return res;
  }

  // ---- Admin sign-in ---------------------------------------------------------------------
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  // The sign-in page and the reset page (opened from the emailed link) must be reachable while signed out.
  const isPublic = pathname === "/admin/login" || pathname === "/admin/reset-password";

  if (!isPublic) {
    const login = req.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = "";
    if (!user) return NextResponse.redirect(login);
    // RLS lets a user read only their own admins row.
    const { data: admin } = await supabase.from("admins").select("user_id").maybeSingle();
    if (!admin) {
      login.search = "?error=not-admin";
      return NextResponse.redirect(login);
    }
  }
  return res;
}

export const config = { matcher: ["/admin/:path*", "/ne", "/ne/:path*"] };
