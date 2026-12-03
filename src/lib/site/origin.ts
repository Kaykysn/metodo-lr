export function siteOrigin(): URL {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (site && !/localhost|127\.0\.0\.1/.test(site)) return new URL(site);
  return new URL("https://metodolr.vercel.app");
}

export const PUBLIC_PAGES = ["/", "/planos", "/solicitar-acesso", "/login", "/privacidade", "/termos"] as const;

export const PRIVATE_PREFIXES = ["/app", "/aluno", "/conta", "/auth", "/aguardando-aprovacao", "/aceite-dos-termos", "/demo"] as const;
