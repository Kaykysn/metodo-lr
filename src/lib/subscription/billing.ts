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

export type WithdrawalState = "requested" | "refund_requested" | "refunded" | "refund_failed";
export interface WithdrawalStatus {
  eligible: boolean;
  reason: string | null;
  deadline: string | null;
  valueCents: number | null;
  last: { id: string; status: WithdrawalState; requestedAt: string; refundedAt: string | null; valueCents: number } | null;
}

const WITHDRAWAL_STATES: readonly WithdrawalState[] = ["requested", "refund_requested", "refunded", "refund_failed"];
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const cents = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null);

export function parseWithdrawalStatus(raw: unknown): WithdrawalStatus {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const l = r.last && typeof r.last === "object" ? (r.last as Record<string, unknown>) : null;
  const lastId = str(l?.id);
  const lastAt = str(l?.requested_at);
  const lastValue = cents(l?.value_cents);
  const lastStatus = WITHDRAWAL_STATES.find((s) => s === l?.status) ?? null;
  const valueCents = cents(r.value_cents);
  const deadline = str(r.deadline);
  return {
    eligible: r.eligible === true && valueCents !== null && deadline !== null,
    reason: str(r.reason),
    deadline,
    valueCents,
    last: lastId && lastAt && lastValue && lastStatus ? { id: lastId, status: lastStatus, requestedAt: lastAt, refundedAt: str(l?.refunded_at), valueCents: lastValue } : null,
  };
}

export const withdrawalNeedsRetry = (s: WithdrawalState) => s === "requested" || s === "refund_failed";
