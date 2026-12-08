import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { APP_MODE, SUPABASE_PUBLIC_KEY, SUPABASE_URL } from "@/lib/app-mode";
import { needsCode } from "@/lib/auth/mfa";
import { isAdminRoute, isBlockedPath, isProtectedRoute, isPublicRoute, needsActivation, needsTerms, termsAcceptancePath } from "@/lib/auth/edge-routes";
import { LEGAL } from "@/lib/legal";
import { buildCsp, captchaOriginsFor, newNonce } from "@/lib/security/csp";

const CAPTCHA_ORIGINS = captchaOriginsFor(process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER);

function withNonce(request: NextRequest, nonce: string, csp: string): Headers {
  const h = new Headers(request.headers);
  h.set("x-nonce", nonce);
  h.set("Content-Security-Policy", csp);
  return h;
}

function validateOrigin(request: NextRequest): boolean {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
    return true;
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("host");

  if (process.env.NODE_ENV === "development") {
    const allowedOrigins = [
      `http://${host}`,
      `https://${host}`,
      "http://localhost:3000",
    ];

    if (origin && allowedOrigins.includes(origin)) {
      return true;
    }

    if (referer && allowedOrigins.some(o => referer.startsWith(o))) {
      return true;
    }
  } else {
    const expectedOrigin = `https://${host}`;

    if (origin === expectedOrigin) {
      return true;
    }

    if (referer && referer.startsWith(expectedOrigin)) {
      return true;
    }
  }

  return false;
}

export async function proxy(request: NextRequest) {
  const nonce = newNonce();
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development", captchaOrigins: CAPTCHA_ORIGINS });
  const res = await route(request, nonce, csp);
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

async function route(request: NextRequest, nonce: string, csp: string): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const next = () => NextResponse.next({ request: { headers: withNonce(request, nonce, csp) } });
  const notFound = () => NextResponse.rewrite(new URL("/404", request.url), { status: 404, request: { headers: withNonce(request, nonce, csp) } });

  if (isBlockedPath(pathname)) return notFound();

  if (!validateOrigin(request)) {
    console.warn(JSON.stringify({ level: "warn", kind: "csrf_origin", method: request.method }));

    return new NextResponse("Forbidden", { status: 403 });
  }

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return next();
  }

  if (isPublicRoute(pathname)) {
    return next();
  }

  const supabaseUrl = SUPABASE_URL;
  const supabaseAnonKey = SUPABASE_PUBLIC_KEY;

  if (APP_MODE !== "supabase" || !supabaseUrl || !supabaseAnonKey) {
    return next();
  }

  let response = next();

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          response = next();
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (isAdminRoute(pathname)) {
    if (!user) return notFound();
    const { data: profile } = await supabase.from("profiles").select("role, status").eq("id", user.id).maybeSingle();
    if (!profile || profile.role !== "admin" || profile.status !== "active") return notFound();
  }

  if (!user && isProtectedRoute(pathname)) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  const guarded = isProtectedRoute(pathname) || isAdminRoute(pathname);
  const { data: lv } = user && guarded ? await supabase.auth.mfa.getAuthenticatorAssuranceLevel() : { data: null };
  if (user && guarded && lv && needsCode(lv.currentLevel, lv.nextLevel)) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("etapa", "codigo");
    redirectUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  const activation = needsActivation(pathname);
  const terms = needsTerms(pathname);
  if (user && (activation || terms)) {
    const { data: p } = await supabase.from("profiles").select("status, activated_at, terms_version").eq("id", user.id).maybeSingle();
    if (activation && p && p.status === "active" && !p.activated_at) {
      return NextResponse.redirect(new URL("/aguardando-aprovacao", request.url));
    }
    if (terms && p && p.terms_version !== LEGAL.termsVersion) {
      return NextResponse.redirect(new URL(termsAcceptancePath(pathname), request.url));
    }
  }

  const areaPanel = /^\/app\/(pilates|musculacao)(\/|$)/.exec(pathname);
  if (user && areaPanel) {
    const { data: allowed } = await supabase.rpc("has_area", { p_area: areaPanel[1] });
    if (allowed !== true) return NextResponse.redirect(new URL("/app/areas", request.url));
  }

  if (user && isAdminRoute(pathname)) {
    if (lv?.currentLevel !== "aal2") {
      const setup = new URL("/conta/seguranca", request.url);
      setup.searchParams.set("redirect", "/admin");
      return NextResponse.redirect(setup);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4)$).*)",
  ],
};
