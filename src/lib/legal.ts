export const LEGAL = {
  platform: "Método LR",
  controller: "Carlos Leandro Pessanha Rangel",
  controllerDocument: "CNPJ 15.841.300/0001-70" as string | null,
  address: "Rua Padre Romeu Pedruzzi, 75, Dom Bosco, Campos dos Goytacazes/RJ, CEP 28030-140",
  dpo: "Carlos Leandro Pessanha Rangel",
  effectiveDate: "8 de dezembro de 2026",
  termsVersion: "2026-12-08",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "metodolr.adm@gmail.com",
} as const;

export function controllerLabel(): string {
  return LEGAL.controllerDocument ? `${LEGAL.controller} (${LEGAL.controllerDocument})` : LEGAL.controller;
}
