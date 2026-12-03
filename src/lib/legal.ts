export const LEGAL = {
  platform: "Método LR",
  controller: "Carlos Leandro Pessanha Rangel",
  controllerDocument: "CNPJ 15.841.300/0001-70" as string | null,
  address: "Rua Padre Romeu Pedruzzi, 75, Dom Bosco, Campos dos Goytacazes/RJ, CEP 28030-140",
  dpo: "Carlos Leandro Pessanha Rangel",
  effectiveDate: "24 de novembro de 2026",
  termsVersion: "2026-11-24",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "metodolr.admin@gmail.com",
} as const;

export function controllerLabel(): string {
  return LEGAL.controllerDocument ? `${LEGAL.controller} (${LEGAL.controllerDocument})` : LEGAL.controller;
}
