export function parseReais(text: string): number | null {
  const t = text.replace(/R\$|\s/g, "");
  let m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(t);
  if (!m) m = /^(\d+)\.(\d{1,2})$/.exec(t);
  if (!m) return null;
  return Number(m[1].replace(/\./g, "")) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export function reaisInput(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}

export function missingCents(p: { valueCents: number; paidValueCents?: number | null }): number {
  return Math.max(0, p.valueCents - (p.paidValueCents ?? 0));
}

export const PAYMENT_LABEL: Record<string, string> = { pendente: "Pendente", parcial: "Parcial", pago: "Paga", isento: "Isenta", cancelado: "Cancelada" };
export const PIX_TYPE_LABEL: Record<string, string> = { cpf: "CPF", cnpj: "CNPJ", email: "E-mail", phone: "Telefone", evp: "Chave aleatória", aleatoria: "Chave aleatória" };

export function competenceLabel(competence: string): string {
  return new Date(`${competence.slice(0, 7)}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
}
