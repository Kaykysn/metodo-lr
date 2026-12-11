export type Area = "pilates" | "musculacao";
export type Profession = "educacao_fisica" | "fisioterapia" | "outra";
export type Council = "CREF" | "CREFITO";
export type AreaStatus = "pendente" | "aprovado" | "recusado";

export const AREAS: Area[] = ["pilates", "musculacao"];
export const AREA_LABEL: Record<Area, string> = { pilates: "Pilates", musculacao: "Musculação" };
export const AREA_PATH: Record<Area, string> = { pilates: "/app/pilates", musculacao: "/app/musculacao" };

export const PROFESSION_LABEL: Record<Profession, string> = {
  educacao_fisica: "Educação Física",
  fisioterapia: "Fisioterapia",
  outra: "Outra profissão",
};

export const COUNCIL_LABEL: Record<Council, string> = {
  CREF: "CREF (Conselho Regional de Educação Física)",
  CREFITO: "CREFITO (Conselho Regional de Fisioterapia e Terapia Ocupacional)",
};

export const STATUS_LABEL: Record<AreaStatus, string> = { pendente: "Em análise", aprovado: "Aprovado", recusado: "Recusado" };

export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"] as const;

export function councilFor(p: Profession): Council | null {
  return p === "educacao_fisica" ? "CREF" : p === "fisioterapia" ? "CREFITO" : null;
}

export interface AreaRule {
  id: string;
  area: Area;
  profession: Profession;
  council: Council;
  active: boolean;
  legalBasis: string;
  sourceUrl: string | null;
  verifiedOn: string | null;
  note: string;
}

export const DEFAULT_RULES: AreaRule[] = [
  {
    id: "musculacao-educacao_fisica-CREF",
    area: "musculacao",
    profession: "educacao_fisica",
    council: "CREF",
    active: true,
    legalBasis: "Lei nº 9.696/1998, arts. 1º e 3º: atividades físicas e do desporto são atribuição do profissional de Educação Física registrado no Conselho Regional (CREF).",
    sourceUrl: "https://www.planalto.gov.br/ccivil_03/leis/l9696.htm",
    verifiedOn: "2026-12-08",
    note: "",
  },
  {
    id: "pilates-educacao_fisica-CREF",
    area: "pilates",
    profession: "educacao_fisica",
    council: "CREF",
    active: true,
    legalBasis: "Lei nº 9.696/1998, arts. 1º e 3º: atividades físicas e do desporto são atribuição do profissional de Educação Física registrado no Conselho Regional (CREF).",
    sourceUrl: "https://www.planalto.gov.br/ccivil_03/leis/l9696.htm",
    verifiedOn: "2026-12-08",
    note: "Há decisões judiciais dizendo que o Pilates não é exclusivo da Educação Física (TRF-1). Esta regra só cobre quem atua como profissional de Educação Física.",
  },
  {
    id: "pilates-fisioterapia-CREFITO",
    area: "pilates",
    profession: "fisioterapia",
    council: "CREFITO",
    active: false,
    legalBasis: "Resolução COFFITO nº 386/2011 (uso do método Pilates pelo fisioterapeuta).",
    sourceUrl: null,
    verifiedOn: null,
    note: "Desativada até a conferência do texto no site oficial do COFFITO. Para ativar, informe o link oficial e a data da conferência.",
  },
  {
    id: "musculacao-fisioterapia-CREFITO",
    area: "musculacao",
    profession: "fisioterapia",
    council: "CREFITO",
    active: false,
    legalBasis: "",
    sourceUrl: null,
    verifiedOn: null,
    note: "Sem norma oficial conferida para prescrição de musculação fora do contexto fisioterapêutico. Desativada até revisão jurídica.",
  },
];

export interface AreaCorrection {
  profession: Profession;
  council: Council | null;
  registryNumber: string | null;
  registryUf: string | null;
}

export interface AreaRequest {
  id: string;
  userId: string;
  area: Area;
  status: AreaStatus;
  profession: Profession;
  council: Council | null;
  registryNumber: string | null;
  registryUf: string | null;
  note: string;
  decisionReason: string | null;
  ruleId: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  submissionCount: number;
  submittedAt: string;
  correction: AreaCorrection | null;
  correctionSubmittedAt: string | null;
  correctionRefusal: string | null;
}

export interface AreaEvent {
  id: string;
  requestId: string;
  area: Area;
  action: "enviado" | "reenviado" | "aprovado" | "recusado" | "correcao_enviada" | "correcao_aprovada" | "correcao_recusada" | "regra_desativada";
  actorId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface AreaRequestInput {
  area: Area;
  profession: Profession;
  council: Council | null;
  registryNumber: string;
  registryUf: string;
  note: string;
}

export function normalizeRegistry(raw: string): string {
  const s = raw.toUpperCase().replace(/[\s./]/g, "");
  const m = s.match(/^(\d{1,7})-?([A-Z])?$/);
  if (!m) return s;
  return m[2] ? `${m[1]}-${m[2]}` : m[1];
}

export function areaRequestProblem(x: AreaRequestInput): string | null {
  if (!AREAS.includes(x.area)) return "Escolha a área.";
  if (!(x.profession in PROFESSION_LABEL)) return "Informe a profissão.";
  const expected = councilFor(x.profession);
  if (expected && x.council !== expected) return `Para ${PROFESSION_LABEL[x.profession]}, informe o registro no ${expected}.`;
  const number = normalizeRegistry(x.registryNumber);
  const uf = x.registryUf.trim().toUpperCase();
  if (x.council) {
    if (!number) return "Informe o número do registro.";
    if (!/^\d{1,7}(-[A-Z])?$/.test(number)) return "Número do registro inválido. Use só os números e, se houver, a letra da categoria.";
    if (!(UFS as readonly string[]).includes(uf)) return "Escolha a UF do registro.";
  }
  if (x.note.length > 1000) return "Observação longa demais (até 1.000 caracteres).";
  return null;
}

export function ruleFor(rules: AreaRule[], area: Area, profession: Profession, council: Council | null): AreaRule | null {
  if (!council) return null;
  return rules.find((r) => r.area === area && r.profession === profession && r.council === council) ?? null;
}

export function approvalBlocker(rules: AreaRule[], r: Pick<AreaRequest, "area" | "profession" | "council" | "registryNumber" | "registryUf">): string | null {
  if (!r.council || !r.registryNumber || !r.registryUf) return "Sem registro em conselho: não há regra que permita aprovar.";
  const rule = ruleFor(rules, r.area, r.profession, r.council);
  if (!rule) return `Nenhuma regra cadastrada para ${AREA_LABEL[r.area]} com ${PROFESSION_LABEL[r.profession]} (${r.council}).`;
  if (!rule.active) return `A regra para ${AREA_LABEL[r.area]} com ${PROFESSION_LABEL[r.profession]} está desativada: ${rule.note || "falta conferir a fonte oficial."}`;
  return null;
}

export function approvalsUnderRule<T extends Pick<AreaRequest, "status" | "ruleId">>(requests: T[], ruleId: string): T[] {
  return requests.filter((r) => r.status === "aprovado" && r.ruleId === ruleId);
}

export function ruleChangeProblem(before: AreaRule, after: AreaRule, affected: number): string | null {
  if (after.active && (!after.legalBasis.trim() || !/^https:\/\//.test(after.sourceUrl ?? "") || !after.verifiedOn)) {
    return "Para ativar, informe a base legal, o link oficial (https) e a data da conferência.";
  }
  if (before.active && !after.active && affected > 0 && after.note.trim().length < 5) {
    return "Há profissionais aprovados com esta regra. Explique na observação por que ela foi desativada: o texto vira o motivo que eles veem.";
  }
  return null;
}

export function ruleOffReason(rule: AreaRule, note: string): string {
  const label = `${AREA_LABEL[rule.area]} para ${PROFESSION_LABEL[rule.profession]}${rule.council ? ` (${rule.council})` : ""}`;
  return `A regra de ${label} foi desativada: ${note.trim()}`.slice(0, 1000);
}

export function correctionBlocker(rules: AreaRule[], r: Pick<AreaRequest, "area" | "correction">): string | null {
  if (!r.correction) return "Não há correção em análise.";
  return approvalBlocker(rules, { area: r.area, ...r.correction });
}

export function approvedAreas(requests: Pick<AreaRequest, "area" | "status">[]): Area[] {
  return AREAS.filter((a) => requests.some((r) => r.area === a && r.status === "aprovado"));
}

export interface AreaAccess {
  areas: Area[];
  unclassified: boolean;
}

export function canUseArea(access: AreaAccess | undefined, area: Area | null | undefined): boolean {
  if (!access) return false;
  if (!area) return access.unclassified;
  return access.areas.includes(area);
}

export function canReadArea(access: AreaAccess | undefined, area: Area | null | undefined): boolean {
  if (!area) return true;
  return !!access?.areas.includes(area);
}

export function isAreaProfessional(access: AreaAccess | undefined): boolean {
  return !!access && (access.unclassified || access.areas.length > 0);
}

export function areaOf(v: unknown): Area | null {
  return v === "pilates" || v === "musculacao" ? v : null;
}

export type PilatesModality = "solo" | "reformer" | "cadeira" | "cadillac" | "barril";
export const PILATES_MODALITIES: { id: PilatesModality; label: string; hint: string }[] = [
  { id: "solo", label: "Solo", hint: "No colchonete, com ou sem acessórios" },
  { id: "reformer", label: "Reformer", hint: "Carrinho com molas e barra de pés" },
  { id: "cadeira", label: "Chair", hint: "Cadeira com pedal e molas" },
  { id: "cadillac", label: "Cadillac", hint: "Mesa com estrutura, barras e molas" },
  { id: "barril", label: "Barrel", hint: "Barril, ladder barrel ou spine corrector" },
];
export const PILATES_MODALITY_LABEL = Object.fromEntries(PILATES_MODALITIES.map((m) => [m.id, m.label])) as Record<PilatesModality, string>;

export function pilatesModalitiesOf(equipment: string[]): PilatesModality[] {
  const text = equipment.join(" ").toLowerCase();
  const out: PilatesModality[] = [];
  if (/colchonete|solo|\bmat\b/.test(text)) out.push("solo");
  if (/reformer/.test(text)) out.push("reformer");
  if (/chair|cadeira/.test(text)) out.push("cadeira");
  if (/cadillac|trap[ée]zio/.test(text)) out.push("cadillac");
  if (/barrel|barril|spine corrector/.test(text)) out.push("barril");
  return out;
}

export type MuscleGroupKey = "peito" | "costas" | "ombros" | "bracos" | "abdome" | "gluteos" | "coxas" | "panturrilhas" | "outros";
export const MUSCLE_GROUPS: { id: MuscleGroupKey; label: string; match: RegExp }[] = [
  { id: "peito", label: "Peito", match: /peitoral|serrátil/ },
  { id: "costas", label: "Costas", match: /dorsa|latíssimo|romboide|trapézio|eretor|redondo maior|multífido|quadrado lombar|torácica/ },
  { id: "ombros", label: "Ombros", match: /deltoide|manguito|supraespinal|infraespinal|subescapular|redondo menor/ },
  { id: "bracos", label: "Braços", match: /^bíceps$|bíceps braquial|^tríceps$|tríceps braquial|braquial|braquiorradial|antebraço/ },
  { id: "abdome", label: "Abdome e tronco", match: /abd[oô]m|oblíquo|transverso|core|tronco/ },
  { id: "gluteos", label: "Glúteos e quadril", match: /glúteo|quadril/ },
  { id: "coxas", label: "Coxas", match: /quadríceps|isquiotibiais|adutor|bíceps femoral|semimembran|semitend|reto femoral|vasto|membros inferiores/ },
  { id: "panturrilhas", label: "Panturrilhas e tornozelos", match: /panturrilha|gastrocnêmio|sóleo|tríceps sural|tibial|fibular|tornozelo/ },
  { id: "outros", label: "Outros", match: /$^/ },
];

export function muscleGroupsOf(primaryMuscles: string[]): MuscleGroupKey[] {
  const names = primaryMuscles.map((m) => m.toLowerCase());
  const found = MUSCLE_GROUPS.filter((g) => names.some((n) => g.match.test(n))).map((g) => g.id);
  return found.length ? found : ["outros"];
}
