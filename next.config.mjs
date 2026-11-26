import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants.js";

function isSecretKey(key) {
  if (/^sb_secret_/i.test(key)) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")).role === "service_role";
  } catch {
    return false;
  }
}

export function appModeProblems(env = process.env) {
  const problems = [];
  if (Object.keys(env).some((k) => k.startsWith("NEXT_PUBLIC_") && /SERVICE|SECRET/i.test(k))) {
    problems.push("Há variável NEXT_PUBLIC_ com SERVICE/SECRET no nome: ela iria para o navegador. Remova.");
  }
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  if (isSecretKey(key)) problems.push("A chave pública do Supabase é uma chave SECRETA (sb_secret_/service_role). Use a publishable (sb_publishable_) ou a anon.");
  const mode = env.NEXT_PUBLIC_APP_MODE;
  if (mode !== "demo" && mode !== "supabase") return [...problems, 'NEXT_PUBLIC_APP_MODE deve ser "demo" ou "supabase".'];
  if (mode === "demo") return problems;
  const placeholder = /seu-projeto|sua-chave|example|exemplo/i;
  const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
  const urlOk = /^https:\/\/[a-z0-9.-]+$/i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url);
  if (!url || placeholder.test(url) || !urlOk) problems.push("NEXT_PUBLIC_SUPABASE_URL ausente ou inválida (esperado https://<projeto>.supabase.co).");
  if (!key || placeholder.test(key) || key.length < 20) problems.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ausente ou inválida.");
  return problems;
}

const isDev = (phase) => phase === PHASE_DEVELOPMENT_SERVER;

const CAPTCHA_ORIGINS = {
  turnstile: "https://challenges.cloudflare.com",
  hcaptcha: "https://hcaptcha.com https://*.hcaptcha.com",
};
const captchaOrigins = CAPTCHA_ORIGINS[(process.env.NEXT_PUBLIC_CAPTCHA_PROVIDER || "turnstile").trim().toLowerCase()] ?? "";
const withCaptcha = (directive) => (captchaOrigins ? `${directive} ${captchaOrigins}` : directive);

const config = (phase) => {
  const problems = appModeProblems();
  if (phase === PHASE_PRODUCTION_BUILD && problems.length) {
    throw new Error(`Configuração de ambiente inválida para o build:\n- ${problems.join("\n- ")}\nVeja .env.example.`);
  }
  if (isDev(phase) && problems.length) {
    console.warn(`[config] ${problems.join(" ")} Rodando em modo demonstração.`);
  }
  return nextConfig(phase);
};

export default config;

const nextConfig = (phase) => ({
  reactStrictMode: true,

  agentRules: false,

  images: {
    qualities: [75, 90],
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              withCaptcha(`script-src 'self' 'unsafe-inline'${isDev(phase) ? " 'unsafe-eval'" : ""}`),
              withCaptcha("style-src 'self' 'unsafe-inline'"),
              "img-src 'self' data: blob: https:",
              "font-src 'self' data:",
              withCaptcha("connect-src 'self' https://*.supabase.co wss://*.supabase.co"),
              withCaptcha("frame-src 'self'"),
              "media-src 'self' blob: https://wger.de https://*.supabase.co",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },

  typescript: {
    ignoreBuildErrors: false,
  },
});
