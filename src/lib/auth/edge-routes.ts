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
  "/aceite-dos-termos",
  "/planos",
] as const;

export const PROTECTED_ROUTES = [
  "/app",
  "/conta",
  "/aluno",
] as const;

export const ADMIN_ROUTES = ["/admin"] as const;

const BLOCKED_SEGMENTS = new Set([
  "includes", "include", "inc", "private", "private_data", "privado", "backend", "supabase", "server",
  "config", "configs", "secrets", "backup", "backups", "bkp", "db", "database", "sql", "logs", "tmp",
  "node_modules", "src", "scripts", "vendor", "cgi-bin", "phpmyadmin", "pma", "wp-admin", "wp-content",
  "wp-includes", "wp-login.php", "xmlrpc.php", "administrator", "server-status",
]);
const BLOCKED_FILE = /(^|\/)\.(?!well-known(\/|$))[^/]*|\.(env|sql|sqlite|db|bak|backup|old|orig|swp|log|ini|conf|cfg|pem|key|crt|p12|pfx|ya?ml|toml|lock|php|asp|aspx|jsp|sh|ps1|py|rb)$/i;

export function isBlockedPath(pathname: string): boolean {
  let path: string;
  try {
    path = decodeURIComponent(pathname).toLowerCase();
  } catch {
    return true;
  }
  if (BLOCKED_FILE.test(path)) return true;
  return path.split("/").some((segment) => BLOCKED_SEGMENTS.has(segment));
}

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

export function needsTerms(pathname: string): boolean {
  return isProtectedRoute(pathname) && !isPublicRoute(pathname);
}

export function termsAcceptancePath(pathname: string): string {
  return `/aceite-dos-termos?next=${encodeURIComponent(pathname)}`;
}
