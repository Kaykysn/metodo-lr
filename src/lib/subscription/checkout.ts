import { callFunction } from "@/lib/supabase/functions";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isPlanId, type PlanId } from "./catalog";
import { isAsaasCheckoutUrl, parseWithdrawalStatus, type WithdrawalStatus } from "./billing";

export async function startCheckout(planId: PlanId): Promise<string> {
  if (!isPlanId(planId)) throw new Error("Plano desconhecido.");
  const r = await callFunction<{ url?: unknown }>("billing", "/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ planId }),
  });
  if (!isAsaasCheckoutUrl(r.url)) throw new Error("O serviço de pagamento devolveu um endereço inesperado. Nenhuma cobrança foi feita.");
  return r.url;
}

export async function cancelRenewal(): Promise<{ paidThrough: string | null }> {
  const r = await callFunction<{ paidThrough?: string | null }>("billing", "/cancelar", { method: "POST" });
  return { paidThrough: r.paidThrough ?? null };
}

export async function withdrawalStatus(): Promise<WithdrawalStatus> {
  const db = getSupabaseBrowserClient();
  if (!db) throw new Error("Backend não configurado.");
  const { data, error } = await db.rpc("billing_withdrawal_status");
  if (error) throw new Error("Não foi possível ler a situação da desistência.");
  return parseWithdrawalStatus(data);
}

export interface WithdrawalResult {
  protocol: string;
  requestedAt: string;
  valueCents: number;
  refund: "requested" | "pending";
  emailed: boolean;
}

export async function requestWithdrawal(): Promise<WithdrawalResult> {
  const r = await callFunction<Partial<WithdrawalResult>>("billing", "/desistir", { method: "POST" });
  if (typeof r.protocol !== "string" || typeof r.requestedAt !== "string" || typeof r.valueCents !== "number" || (r.refund !== "requested" && r.refund !== "pending")) {
    throw new Error("O servidor devolveu uma resposta inesperada. Atualize a página para ver a situação do pedido.");
  }
  return { protocol: r.protocol, requestedAt: r.requestedAt, valueCents: r.valueCents, refund: r.refund, emailed: r.emailed === true };
}
