import { getPlan, type PlanId } from "./catalog";

export const BILLING_ENABLED = false as const;

export const BILLING_UNAVAILABLE_MESSAGE = "As assinaturas estarão disponíveis em breve. Nenhuma cobrança foi feita.";

export type CheckoutResult = { status: "unavailable"; message: string; planId: PlanId };

export async function requestCheckout(planId: PlanId): Promise<CheckoutResult> {
  getPlan(planId);
  return { status: "unavailable", message: BILLING_UNAVAILABLE_MESSAGE, planId };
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
