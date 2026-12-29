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
