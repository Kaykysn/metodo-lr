export const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/solicitar-acesso",
  "/aguardando-aprovacao",
  "/demo",
  "/privacidade",
  "/termos",
  "/auth/callback",
  "/auth/reset-password",
  "/auth/primeiro-acesso",
  "/planos",
] as const;

export const PROTECTED_ROUTES = [
  "/app",
  "/conta",
  "/aluno",
] as const;

export const ADMIN_ROUTES = ["/admin"] as const;

function matchesSegment(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some((route) => matchesSegment(pathname, route));
}

export function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_ROUTES.some((route) => matchesSegment(pathname, route));
}

export function isAdminRoute(pathname: string): boolean {
  return ADMIN_ROUTES.some((route) => matchesSegment(pathname, route));
}

export function isAccountRoute(pathname: string): boolean {
  return matchesSegment(pathname, "/conta");
}

export function needsActivation(pathname: string): boolean {
  return isProtectedRoute(pathname) && !isAccountRoute(pathname) && !isPublicRoute(pathname);
}
