const CAPTCHA_ORIGINS: Record<string, string> = {
  turnstile: "https://challenges.cloudflare.com",
  hcaptcha: "https://hcaptcha.com https://*.hcaptcha.com",
};

export function captchaOriginsFor(provider: string | undefined): string {
  return CAPTCHA_ORIGINS[(provider || "turnstile").trim().toLowerCase()] ?? "";
}

export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

export function buildCsp(nonce: string, opts: { dev: boolean; captchaOrigins: string }): string {
  const withCaptcha = (d: string) => (opts.captchaOrigins ? `${d} ${opts.captchaOrigins}` : d);
  return [
    "default-src 'self'",
    withCaptcha(`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.dev ? " 'unsafe-eval'" : ""}`),
    withCaptcha("style-src 'self' 'unsafe-inline'"),
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    withCaptcha("connect-src 'self' https://*.supabase.co wss://*.supabase.co"),
    withCaptcha("frame-src 'self'"),
    "media-src 'self' blob: https://wger.de https://*.supabase.co",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
