export const BILLING_ENABLED: boolean = process.env.NEXT_PUBLIC_BILLING_ENABLED === "true";

export const BILLING_UNAVAILABLE_MESSAGE = "As assinaturas estarão disponíveis em breve. Nenhuma cobrança foi feita.";

export function firstChargeDate(trialEndsAt: string | null, nowMs: number): Date {
  const end = trialEndsAt ? Date.parse(trialEndsAt) : NaN;
  return Number.isFinite(end) && end > nowMs ? new Date(end) : new Date(nowMs);
}

export function isAsaasCheckoutUrl(v: unknown): v is string {
  if (typeof v !== "string") return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && (u.hostname === "asaas.com" || u.hostname.endsWith(".asaas.com"));
  } catch {
    return false;
  }
}

export interface SupportConfig {
  prioritySupportReady: boolean;
  channelUrl: string | null;
  hours: string | null;
}

export function readSupportConfig(env: Record<string, string | undefined>): SupportConfig {
  const url = env.PRIORITY_SUPPORT_CHANNEL_URL?.trim() || null;
  const hours = env.PRIORITY_SUPPORT_HOURS?.trim() || null;
  const validUrl = !!url && /^(mailto:|https:\/\/)/i.test(url);
  return { prioritySupportReady: validUrl && !!hours, channelUrl: validUrl ? url : null, hours };
}
