import type { Answer, AssessmentBlocks, ISODate } from "./types";

export type CompositionMethod = "nao_informado" | "bioimpedancia" | "dobras" | "outro";
export type Hydration = "nao_informado" | "habitual" | "abaixo" | "acima";
export type BiaTechnology = "nao_informado" | "frequencia_unica" | "multifrequencia" | "bis";
export type BiaConfiguration = "nao_informada" | "mao_pe" | "pe_pe" | "mao_mao" | "segmentar" | "outra";
export type Segment = "corpo_inteiro" | "braco_direito" | "braco_esquerdo" | "tronco" | "perna_direita" | "perna_esquerda";
export type Sex = "nao_informado" | "feminino" | "masculino";

export const COMPOSITION_METRICS = [
  { key: "weightKg", label: "Peso", unit: "kg", max: 400, step: 0.1 },
  { key: "heightCm", label: "Estatura", unit: "cm", max: 250, step: 0.1 },
  { key: "fatPercent", label: "Gordura corporal", unit: "%", max: 80, step: 0.1 },
  { key: "fatMassKg", label: "Massa de gordura", unit: "kg", max: 300, step: 0.1 },
  { key: "leanMassKg", label: "Massa livre de gordura (MLG)", unit: "kg", max: 200, step: 0.1 },
  { key: "muscleMassKg", label: "Massa muscular (como o aparelho define)", unit: "kg", max: 150, step: 0.1 },
  { key: "bodyWaterL", label: "Água corporal total", unit: "L", max: 150, step: 0.1 },
  { key: "bodyWaterPercent", label: "Água corporal", unit: "%", max: 90, step: 0.1 },
  { key: "visceralFat", label: "Gordura visceral", unit: "nível do aparelho", max: 100, step: 0.5 },
  { key: "bmrKcal", label: "Taxa metabólica basal", unit: "kcal/dia", max: 6000, step: 1 },
  { key: "phaseAngle", label: "Ângulo de fase", unit: "°", max: 20, step: 0.1 },
] as const;

export type CompositionMetric = (typeof COMPOSITION_METRICS)[number]["key"];
export type CompositionValues = Record<CompositionMetric, number | null>;

export const SEGMENTAL_METRICS = ["leanMassKg", "muscleMassKg", "fatMassKg", "fatPercent", "bodyWaterL"] as const satisfies readonly CompositionMetric[];
export type SegmentalMetric = (typeof SEGMENTAL_METRICS)[number];

export interface SegmentalResult {
  id: string;
  metric: SegmentalMetric;
  segment: Exclude<Segment, "corpo_inteiro">;
  value: number | null;
  reportLabel: string;
}

export interface RawImpedance {
  id: string;
  frequencyKhz: number | null;
  segment: Segment;
  resistanceOhm: number | null;
  reactanceOhm: number | null;
}

export interface StoredCalculation {
  id: string;
  equationId: string;
  equationVersion: string;
  metric: CompositionMetric;
  value: number;
  unit: string;
  inputs: Record<string, number | string>;
  calculatedAt: string;
}

export interface BodyComposition {
  method: CompositionMethod;
  technology: BiaTechnology;
  configuration: BiaConfiguration;
  frequenciesKhz: number[];
  manufacturer: string;
  model: string;
  protocol: string;
  date: ISODate | "";
  conditions: {
    fasting: Answer;
    hydration: Hydration;
    time: string;
    exerciseBefore: Answer;
  };
  responsible: { id: string; name: string } | null;
  subject: { sex: Sex; ageYears: number | null; healthyAdult: Answer };
  values: CompositionValues;
  phaseAngleKhz: number | null;
  labels: Partial<Record<CompositionMetric, string>>;
  segmental: SegmentalResult[];
  raw: RawImpedance[];
  calculations: StoredCalculation[];
  note: string;
}

export const METHOD_LABEL: Record<CompositionMethod, string> = {
  nao_informado: "Não informado",
  bioimpedancia: "Bioimpedância",
  dobras: "Dobras cutâneas",
  outro: "Outro método",
};

export const TECHNOLOGY_LABEL: Record<BiaTechnology, string> = {
  nao_informado: "Não informada",
  frequencia_unica: "Frequência única (SF-BIA)",
  multifrequencia: "Multifrequência (MF-BIA)",
  bis: "Espectroscopia (BIS)",
};

export const CONFIGURATION_LABEL: Record<BiaConfiguration, string> = {
  nao_informada: "Não informada",
  mao_pe: "Mão-pé (corpo inteiro, deitado)",
  pe_pe: "Pé-pé (balança)",
  mao_mao: "Mão-mão (portátil)",
  segmentar: "Segmentar (braços, tronco e pernas)",
  outra: "Outra",
};

export const SEGMENT_LABEL: Record<Segment, string> = {
  corpo_inteiro: "Corpo inteiro",
  braco_direito: "Braço direito",
  braco_esquerdo: "Braço esquerdo",
  tronco: "Tronco",
  perna_direita: "Perna direita",
  perna_esquerda: "Perna esquerda",
};

export const SEX_LABEL: Record<Sex, string> = { nao_informado: "Não informado", feminino: "Feminino", masculino: "Masculino" };

export const HYDRATION_LABEL: Record<Hydration, string> = {
  nao_informado: "Não informada",
  habitual: "Habitual",
  abaixo: "Abaixo do habitual",
  acima: "Acima do habitual",
};

const UNANSWERED: Answer = { state: "unanswered" };
const ANSWER_STATES = new Set(["unanswered", "not_assessed", "not_applicable", "no", "yes", "value"]);
const METRIC_BY_KEY = new Map(COMPOSITION_METRICS.map((m) => [m.key as string, m]));

let seq = 0;
export const compositionId = (p: string) => `${p}_${Date.now().toString(36)}${(seq++).toString(36)}`;

export function emptyComposition(): BodyComposition {
  return {
    method: "nao_informado",
    technology: "nao_informado",
    configuration: "nao_informada",
    frequenciesKhz: [],
    manufacturer: "",
    model: "",
    protocol: "",
    date: "",
    conditions: { fasting: UNANSWERED, hydration: "nao_informado", time: "", exerciseBefore: UNANSWERED },
    responsible: null,
    subject: { sex: "nao_informado", ageYears: null, healthyAdult: UNANSWERED },
    values: Object.fromEntries(COMPOSITION_METRICS.map((m) => [m.key, null])) as CompositionValues,
    phaseAngleKhz: null,
    labels: {},
    segmental: [],
    raw: [],
    calculations: [],
    note: "",
  };
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function compositionOf(blocks: Pick<AssessmentBlocks, "composition"> | null | undefined): BodyComposition {
  const base = emptyComposition();
  const raw = obj(blocks?.composition);
  if (!Object.keys(raw).length) return base;
  const ans = (v: unknown): Answer => (v && typeof v === "object" && ANSWER_STATES.has((v as Answer).state) ? (v as Answer) : UNANSWERED);
  const c = obj(raw.conditions);
  const values = { ...base.values };
  const rv = obj(raw.values);
  for (const m of COMPOSITION_METRICS) values[m.key] = num(rv[m.key]);
  const labels: BodyComposition["labels"] = {};
  for (const [k, v] of Object.entries(obj(raw.labels))) if (METRIC_BY_KEY.has(k) && typeof v === "string" && v.trim()) labels[k as CompositionMetric] = v.slice(0, 80);
  const subj = obj(raw.subject);
  const resp = obj(raw.responsible);
  const legacyDevice = str(raw.device).trim();
  const hasNewDevice = typeof raw.manufacturer === "string" || typeof raw.model === "string";
  return {
    method: typeof raw.method === "string" && raw.method in METHOD_LABEL ? (raw.method as CompositionMethod) : "nao_informado",
    technology: typeof raw.technology === "string" && raw.technology in TECHNOLOGY_LABEL ? (raw.technology as BiaTechnology) : "nao_informado",
    configuration: typeof raw.configuration === "string" && raw.configuration in CONFIGURATION_LABEL ? (raw.configuration as BiaConfiguration) : "nao_informada",
    frequenciesKhz: arr(raw.frequenciesKhz).map(num).filter((x): x is number => x !== null),
    manufacturer: hasNewDevice ? str(raw.manufacturer) : "",
    model: hasNewDevice ? str(raw.model) : legacyDevice,
    protocol: str(raw.protocol),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(raw.date)) ? (raw.date as ISODate) : "",
    conditions: {
      fasting: ans(c.fasting),
      hydration: typeof c.hydration === "string" && c.hydration in HYDRATION_LABEL ? (c.hydration as Hydration) : "nao_informado",
      time: /^\d{2}:\d{2}$/.test(str(c.time)) ? (c.time as string) : "",
      exerciseBefore: ans(c.exerciseBefore),
    },
    responsible: typeof resp.id === "string" && resp.id ? { id: resp.id, name: str(resp.name) } : null,
    subject: {
      sex: typeof subj.sex === "string" && subj.sex in SEX_LABEL ? (subj.sex as Sex) : "nao_informado",
      ageYears: num(subj.ageYears),
      healthyAdult: ans(subj.healthyAdult),
    },
    values,
    phaseAngleKhz: num(raw.phaseAngleKhz),
    labels,
    segmental: arr(raw.segmental).flatMap((x) => {
      const r = obj(x);
      if (!(SEGMENTAL_METRICS as readonly string[]).includes(str(r.metric)) || !(str(r.segment) in SEGMENT_LABEL) || r.segment === "corpo_inteiro") return [];
      return [{ id: str(r.id) || compositionId("sg"), metric: r.metric as SegmentalMetric, segment: r.segment as SegmentalResult["segment"], value: num(r.value), reportLabel: str(r.reportLabel).slice(0, 80) }];
    }),
    raw: arr(raw.raw).flatMap((x) => {
      const r = obj(x);
      return [{ id: str(r.id) || compositionId("rw"), frequencyKhz: num(r.frequencyKhz), segment: str(r.segment) in SEGMENT_LABEL ? (r.segment as Segment) : "corpo_inteiro", resistanceOhm: num(r.resistanceOhm), reactanceOhm: num(r.reactanceOhm) }];
    }),
    calculations: arr(raw.calculations).flatMap((x) => {
      const r = obj(x);
      const value = num(r.value);
      if (value === null || !str(r.equationId) || !METRIC_BY_KEY.has(str(r.metric))) return [];
      const inputs: StoredCalculation["inputs"] = {};
      for (const [k, v] of Object.entries(obj(r.inputs))) if (typeof v === "number" || typeof v === "string") inputs[k] = v;
      return [{ id: str(r.id) || compositionId("cl"), equationId: str(r.equationId), equationVersion: str(r.equationVersion), metric: r.metric as CompositionMetric, value, unit: str(r.unit), inputs, calculatedAt: str(r.calculatedAt) }];
    }),
    note: str(raw.note),
  };
}

export function hasCompositionData(c: BodyComposition): boolean {
  return (
    COMPOSITION_METRICS.some((m) => c.values[m.key] !== null) ||
    c.segmental.some((s) => s.value !== null) ||
    c.raw.some((r) => r.resistanceOhm !== null || r.reactanceOhm !== null) ||
    c.calculations.length > 0
  );
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ");

export function deviceLabel(c: BodyComposition): string {
  return norm([c.manufacturer, c.model].filter((x) => x.trim()).join(" "));
}

export function instrumentKey(c: BodyComposition): string {
  return `${c.method}|${deviceLabel(c).toLowerCase()}`;
}

export function instrumentLabel(c: BodyComposition): string {
  const device = deviceLabel(c);
  if (c.method === "nao_informado") return device ? `${device} (método não informado)` : "método e aparelho não informados";
  return device ? `${METHOD_LABEL[c.method]} · ${device}` : `${METHOD_LABEL[c.method]} · aparelho não informado`;
}

const freqText = (list: number[]) => (list.length ? [...list].sort((a, b) => a - b).map((f) => `${f.toLocaleString("pt-BR")} kHz`).join(", ") : "não informadas");

export function setupLabel(c: BodyComposition): string {
  const parts: string[] = [];
  if (c.method === "bioimpedancia") {
    parts.push(`tecnologia: ${c.technology === "nao_informado" ? "não informada" : TECHNOLOGY_LABEL[c.technology]}`);
    parts.push(`configuração: ${CONFIGURATION_LABEL[c.configuration].toLowerCase()}`);
    parts.push(`frequências: ${freqText(c.frequenciesKhz)}`);
  }
  parts.push(`protocolo: ${norm(c.protocol) || "não informado"}`);
  return parts.join(" · ");
}

export interface PhaseAngle {
  rawId: string;
  frequencyKhz: number;
  segment: Segment;
  degrees: number;
}

export function phaseAngleDegrees(resistanceOhm: number, reactanceOhm: number): number {
  return (Math.atan2(reactanceOhm, resistanceOhm) * 180) / Math.PI;
}

export function phaseAngles(c: BodyComposition): PhaseAngle[] {
  return c.raw.flatMap((r) => {
    if (r.frequencyKhz === null || r.resistanceOhm === null || r.reactanceOhm === null) return [];
    if (r.resistanceOhm <= 0 || r.reactanceOhm < 0) return [];
    return [{ rawId: r.id, frequencyKhz: r.frequencyKhz, segment: r.segment, degrees: Math.round(phaseAngleDegrees(r.resistanceOhm, r.reactanceOhm) * 10) / 10 }];
  });
}

export function phaseAngleName(frequencyKhz: number | null, segment: Segment = "corpo_inteiro"): string {
  const f = frequencyKhz === null ? "frequência não informada" : `${frequencyKhz.toLocaleString("pt-BR")} kHz`;
  return `Ângulo de fase a ${f}${segment === "corpo_inteiro" ? "" : `, ${SEGMENT_LABEL[segment].toLowerCase()}`}`;
}

export interface EquationDef {
  id: string;
  version: string;
  name: string;
  reference: string;
  doi: string;
  url: string;
  output: { metric: CompositionMetric; unit: string; label: string };
  formula: string;
  inputs: string[];
  frequencyKhz: number;
  configuration: BiaConfiguration;
  segment: Segment;
  developedWith: string;
  population: string;
  limits: { ageMin: number; ageMax: number; bmiMin: number; bmiMax: number };
  accuracy: string;
}

export const KYLE_2001: EquationDef = {
  id: "kyle-2001-mlg",
  version: "1",
  name: "Kyle et al. 2001 (Genebra)",
  reference: "Kyle UG, Genton L, Karsegard L, Slosman DO, Pichard C. Single prediction equation for bioelectrical impedance analysis in adults aged 20–94 years. Nutrition. 2001;17(3):248–253.",
  doi: "10.1016/s0899-9007(00)00553-0",
  url: "https://doi.org/10.1016/s0899-9007(00)00553-0",
  output: { metric: "leanMassKg", unit: "kg", label: "Massa livre de gordura estimada" },
  formula: "MLG (kg) = −4,104 + 0,518 × estatura²/R + 0,231 × peso + 0,130 × Xc + 4,229 × sexo (masculino = 1, feminino = 0)",
  inputs: ["estatura (cm)", "peso (kg)", "R a 50 kHz (Ω)", "Xc a 50 kHz (Ω)", "sexo"],
  frequencyKhz: 50,
  configuration: "mao_pe",
  segment: "corpo_inteiro",
  developedWith: "Xitron 4000B, eletrodos mão-pé, pessoa deitada; referência DXA",
  population: "Adultos saudáveis de 22 a 94 anos, IMC de 17,0 a 33,8 kg/m², Suíça",
  limits: { ageMin: 22, ageMax: 94, bmiMin: 17, bmiMax: 33.8 },
  accuracy: "Erro padrão da estimativa de 1,72 kg; r = 0,986 em relação à DXA",
};

export const EQUATIONS: EquationDef[] = [KYLE_2001];

export function kyle2001(x: { sex: "feminino" | "masculino"; heightCm: number; weightKg: number; resistanceOhm: number; reactanceOhm: number }): number {
  const v = -4.104 + (0.518 * x.heightCm ** 2) / x.resistanceOhm + 0.231 * x.weightKg + 0.13 * x.reactanceOhm + 4.229 * (x.sex === "masculino" ? 1 : 0);
  return Math.round(v * 10) / 10;
}

export type EquationCheck =
  | { ok: true; value: number; inputs: StoredCalculation["inputs"] }
  | { ok: false; reasons: string[] };

export function checkEquation(c: BodyComposition, eq: EquationDef = KYLE_2001): EquationCheck {
  const reasons: string[] = [];
  if (c.method !== "bioimpedancia") reasons.push("A equação é de bioimpedância: escolha esse método.");
  if (c.configuration !== eq.configuration) {
    reasons.push(c.configuration === "nao_informada"
      ? `Informe a configuração dos eletrodos. A equação vale só para ${CONFIGURATION_LABEL[eq.configuration].toLowerCase()}.`
      : `A equação vale só para ${CONFIGURATION_LABEL[eq.configuration].toLowerCase()}, e esta medição foi ${CONFIGURATION_LABEL[c.configuration].toLowerCase()}.`);
  }
  const reading = c.raw.find((r) => r.frequencyKhz === eq.frequencyKhz && r.segment === eq.segment && r.resistanceOhm !== null && r.reactanceOhm !== null);
  if (!reading) reasons.push(`Faltam R e Xc a ${eq.frequencyKhz} kHz do corpo inteiro, na mesma leitura.`);
  else if (reading.resistanceOhm! <= 0 || reading.reactanceOhm! < 0) reasons.push("R precisa ser maior que zero e Xc não pode ser negativa.");
  const h = c.values.heightCm;
  const w = c.values.weightKg;
  if (h === null) reasons.push("Falta a estatura.");
  if (w === null) reasons.push("Falta o peso.");
  if (c.subject.sex === "nao_informado") reasons.push("Falta o sexo: a equação tem um termo para ele.");
  const age = c.subject.ageYears;
  if (age === null) reasons.push("Falta a idade.");
  else if (age < eq.limits.ageMin || age > eq.limits.ageMax) reasons.push(`A equação foi validada de ${eq.limits.ageMin} a ${eq.limits.ageMax} anos (idade informada: ${age}).`);
  if (h !== null && w !== null && h > 0) {
    const bmi = w / (h / 100) ** 2;
    if (bmi < eq.limits.bmiMin || bmi > eq.limits.bmiMax) {
      reasons.push(`O IMC calculado (${bmi.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}) está fora da faixa validada (${eq.limits.bmiMin.toLocaleString("pt-BR")} a ${eq.limits.bmiMax.toLocaleString("pt-BR")}).`);
    }
  }
  if (c.subject.healthyAdult.state !== "yes") {
    reasons.push(c.subject.healthyAdult.state === "no"
      ? "A equação foi validada em adultos saudáveis; para esta pessoa ela não se aplica."
      : "Confirme se a pessoa é um adulto saudável, como na população de validação.");
  }
  if (reasons.length) return { ok: false, reasons };
  const sex = c.subject.sex as "feminino" | "masculino";
  const inputs = { heightCm: h!, weightKg: w!, resistanceOhm: reading!.resistanceOhm!, reactanceOhm: reading!.reactanceOhm!, sex, ageYears: age!, frequencyKhz: eq.frequencyKhz };
  return { ok: true, value: kyle2001({ sex, heightCm: h!, weightKg: w!, resistanceOhm: inputs.resistanceOhm, reactanceOhm: inputs.reactanceOhm }), inputs };
}

export function calculate(c: BodyComposition, eq: EquationDef = KYLE_2001, now = new Date()): StoredCalculation | null {
  const r = checkEquation(c, eq);
  if (!r.ok) return null;
  return { id: compositionId("cl"), equationId: eq.id, equationVersion: eq.version, metric: eq.output.metric, value: r.value, unit: eq.output.unit, inputs: r.inputs, calculatedAt: now.toISOString() };
}

export const equationById = (id: string) => EQUATIONS.find((e) => e.id === id) ?? null;

export function calculationLabel(calc: Pick<StoredCalculation, "equationId" | "equationVersion">): string {
  const eq = equationById(calc.equationId);
  return `${eq ? eq.name : calc.equationId}, versão ${calc.equationVersion || "não informada"}`;
}

export function calculationIsStale(c: BodyComposition, calc: StoredCalculation): boolean {
  const eq = equationById(calc.equationId);
  if (!eq) return false;
  const r = checkEquation(c, eq);
  if (!r.ok) return true;
  return Object.entries(r.inputs).some(([k, v]) => calc.inputs[k] !== v);
}

export interface CompositionProblem {
  level: "erro" | "aviso";
  text: string;
}

export function compositionProblems(c: BodyComposition): CompositionProblem[] {
  const out: CompositionProblem[] = [];
  const err = (text: string) => out.push({ level: "erro", text });
  const warn = (text: string) => out.push({ level: "aviso", text });
  const v = c.values;
  for (const m of COMPOSITION_METRICS) {
    const x = v[m.key];
    if (x !== null && (x < 0 || x > m.max)) err(`${m.label}: ${x.toLocaleString("pt-BR")} ${m.unit} está fora do possível (0 a ${m.max.toLocaleString("pt-BR")}).`);
  }
  for (const f of c.frequenciesKhz) if (f <= 0 || f > 1000) err(`Frequência de ${f.toLocaleString("pt-BR")} kHz fora da faixa da bioimpedância (acima de 0 até 1.000 kHz).`);
  if (c.technology === "frequencia_unica" && new Set(c.frequenciesKhz).size > 1) warn("Tecnologia de frequência única com mais de uma frequência informada. Confira o laudo.");
  if (c.technology === "multifrequencia" && c.frequenciesKhz.length === 1) warn("Multifrequência com uma frequência só informada. Liste todas as que o aparelho usa.");
  if (v.phaseAngle !== null && c.phaseAngleKhz === null) warn("Informe a frequência do ângulo de fase do aparelho: sem ela, o valor não pode ser comparado.");

  const seen = new Set<string>();
  c.raw.forEach((r, i) => {
    const n = `Leitura ${i + 1}`;
    if (r.resistanceOhm === null && r.reactanceOhm === null) return;
    if (r.frequencyKhz === null) err(`${n}: informe a frequência de R e Xc.`);
    else if (r.frequencyKhz <= 0 || r.frequencyKhz > 1000) err(`${n}: frequência fora da faixa (acima de 0 até 1.000 kHz).`);
    if (r.resistanceOhm !== null && r.resistanceOhm <= 0) err(`${n}: R precisa ser maior que zero (em ohms).`);
    if (r.reactanceOhm !== null && r.reactanceOhm < 0) err(`${n}: informe Xc como valor positivo (em ohms).`);
    if (r.resistanceOhm === null || r.reactanceOhm === null) warn(`${n}: falta ${r.resistanceOhm === null ? "R" : "Xc"}. O ângulo de fase precisa dos dois, da mesma leitura.`);
    if (r.resistanceOhm !== null && r.reactanceOhm !== null && r.reactanceOhm > r.resistanceOhm) warn(`${n}: Xc maior que R é incomum. Confira se os campos não foram trocados.`);
    if (r.segment === "corpo_inteiro" && r.resistanceOhm !== null && r.frequencyKhz !== null && r.frequencyKhz >= 5 && r.frequencyKhz <= 100 && (r.resistanceOhm < 200 || r.resistanceOhm > 1500)) {
      warn(`${n}: R de corpo inteiro costuma ficar entre 200 e 1.500 Ω. Confira a unidade (ohms) e o valor.`);
    }
    const k = `${r.frequencyKhz}|${r.segment}`;
    if (r.frequencyKhz !== null && seen.has(k)) err(`${n}: já existe outra leitura a ${r.frequencyKhz} kHz para ${SEGMENT_LABEL[r.segment].toLowerCase()}.`);
    seen.add(k);
  });

  const segSeen = new Set<string>();
  for (const s of c.segmental) {
    const k = `${s.metric}|${s.segment}`;
    const m = METRIC_BY_KEY.get(s.metric)!;
    if (segSeen.has(k)) err(`${m.label} de ${SEGMENT_LABEL[s.segment].toLowerCase()} aparece duas vezes.`);
    segSeen.add(k);
    if (s.value !== null && (s.value < 0 || s.value > m.max)) err(`${m.label} de ${SEGMENT_LABEL[s.segment].toLowerCase()} fora do possível.`);
  }

  const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
  if (v.weightKg !== null && v.fatPercent !== null && v.leanMassKg !== null && !near(v.weightKg * (1 - v.fatPercent / 100), v.leanMassKg, 1.5)) {
    warn("Peso, % de gordura e massa livre de gordura não fecham entre si (diferença acima de 1,5 kg). Confira se a massa livre de gordura não é outra medida do laudo, como a massa muscular.");
  }
  if (v.weightKg !== null && v.fatMassKg !== null && v.leanMassKg !== null && !near(v.fatMassKg + v.leanMassKg, v.weightKg, 1.5)) {
    warn("Massa de gordura + massa livre de gordura não somam o peso (diferença acima de 1,5 kg).");
  }
  if (v.muscleMassKg !== null && v.leanMassKg !== null && v.muscleMassKg > v.leanMassKg) {
    warn("Massa muscular maior que a massa livre de gordura não é possível: a muscular faz parte da livre de gordura. Confira os campos.");
  }
  if (v.bodyWaterL !== null && v.leanMassKg !== null && v.bodyWaterL > v.leanMassKg) warn("Água corporal maior que a massa livre de gordura é incomum. Confira os campos.");
  if (v.bodyWaterL !== null && v.bodyWaterPercent !== null && v.weightKg !== null && !near((v.bodyWaterL / v.weightKg) * 100, v.bodyWaterPercent, 3)) {
    warn("Água corporal em litros e em % não batem com o peso. Confira o laudo.");
  }
  if (v.weightKg !== null && v.leanMassKg !== null && v.leanMassKg > v.weightKg) err("Massa livre de gordura maior que o peso.");
  if (v.weightKg !== null && v.fatMassKg !== null && v.fatMassKg > v.weightKg) err("Massa de gordura maior que o peso.");
  for (const calc of c.calculations) if (calculationIsStale(c, calc)) warn(`Os dados mudaram depois do cálculo de ${calculationLabel(calc)}. Recalcule ou remova o valor antigo.`);
  return out;
}

export function comparabilityIssues(a: BodyComposition, b: BodyComposition): string[] {
  if (!hasCompositionData(a) || !hasCompositionData(b)) return [];
  const out: string[] = [];
  if (a.method !== b.method) {
    out.push(`Métodos diferentes (${METHOD_LABEL[a.method]} e ${METHOD_LABEL[b.method]}). Os valores não são comparáveis entre si: cada método estima a composição de um jeito.`);
    return out;
  }
  const da = deviceLabel(a);
  const db = deviceLabel(b);
  if (!da || !db) out.push("Aparelho não informado em uma das medições. Sem saber se foi o mesmo aparelho, trate a diferença com cautela.");
  else if (instrumentKey(a) !== instrumentKey(b)) out.push(`Aparelhos diferentes (${da} e ${db}). Cada marca e modelo usa a própria fórmula, então a diferença pode ser do aparelho, e não do corpo.`);
  if (a.method === "bioimpedancia") {
    if (a.technology !== "nao_informado" && b.technology !== "nao_informado" && a.technology !== b.technology) out.push(`Tecnologias diferentes (${TECHNOLOGY_LABEL[a.technology]} e ${TECHNOLOGY_LABEL[b.technology]}).`);
    if (a.configuration !== "nao_informada" && b.configuration !== "nao_informada" && a.configuration !== b.configuration) out.push(`Configurações diferentes (${CONFIGURATION_LABEL[a.configuration].toLowerCase()} e ${CONFIGURATION_LABEL[b.configuration].toLowerCase()}).`);
    const fa = [...a.frequenciesKhz].sort((x, y) => x - y).join(",");
    const fb = [...b.frequenciesKhz].sort((x, y) => x - y).join(",");
    if (fa && fb && fa !== fb) out.push(`Frequências diferentes (${freqText(a.frequenciesKhz)} e ${freqText(b.frequenciesKhz)}).`);
  }
  const pa = norm(a.protocol).toLowerCase();
  const pb = norm(b.protocol).toLowerCase();
  if (pa && pb && pa !== pb) out.push("Protocolos diferentes. O preparo e a posição mudam o resultado.");
  else if ((pa || pb) && !(pa && pb)) out.push("Protocolo informado em só uma das medições.");
  const eqs = (c: BodyComposition) => new Map(c.calculations.map((x) => [x.metric, `${x.equationId}@${x.equationVersion}`]));
  const ea = eqs(a);
  const eb = eqs(b);
  for (const [metric, e] of ea) if (eb.has(metric) && eb.get(metric) !== e) out.push("Estimativas feitas com equações ou versões diferentes.");
  return out;
}

export function comparabilityWarning(a: BodyComposition, b: BodyComposition): string | null {
  const issues = comparabilityIssues(a, b);
  return issues.length ? issues.join(" ") : null;
}

export function conditionDifferences(a: BodyComposition, b: BodyComposition): string[] {
  if (!hasCompositionData(a) || !hasCompositionData(b)) return [];
  const out: string[] = [];
  const known = (x: Answer) => x.state === "yes" || x.state === "no";
  if (known(a.conditions.fasting) && known(b.conditions.fasting) && a.conditions.fasting.state !== b.conditions.fasting.state) out.push("jejum");
  if (a.conditions.hydration !== "nao_informado" && b.conditions.hydration !== "nao_informado" && a.conditions.hydration !== b.conditions.hydration) out.push("hidratação");
  if (known(a.conditions.exerciseBefore) && known(b.conditions.exerciseBefore) && a.conditions.exerciseBefore.state !== b.conditions.exerciseBefore.state) out.push("exercício antes da medição");
  if (a.conditions.time && b.conditions.time) {
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    if (Math.abs(mins(a.conditions.time) - mins(b.conditions.time)) > 120) out.push("horário (mais de 2 h de diferença)");
  }
  return out;
}

export type ValueSource = "aparelho" | "calculado";

export interface CompositionPoint {
  date: ISODate;
  value: number;
  context: string;
  caveats?: string[];
}

export interface CompositionSeries {
  key: string;
  metric: CompositionMetric;
  label: string;
  unit: string;
  segment: Segment;
  source: ValueSource;
  sourceLabel: string;
  instrument: string;
  points: CompositionPoint[];
}

type Dated = { date: ISODate; version: number; blocks: Pick<AssessmentBlocks, "composition"> };

export function compositionSeries(assessments: Dated[]): CompositionSeries[] {
  const map = new Map<string, CompositionSeries & { last?: BodyComposition }>();
  const sorted = [...assessments].map((a) => ({ a, c: compositionOf(a.blocks) })).sort((x, y) => (x.c.date || x.a.date).localeCompare(y.c.date || y.a.date));
  const add = (c: BodyComposition, a: Dated, key: string, base: Omit<CompositionSeries, "points" | "key">, value: number) => {
    const k = `${key}#${instrumentKey(c)}`;
    if (!map.has(k)) map.set(k, { ...base, key: k, points: [] });
    const s = map.get(k)!;
    const caveats = s.last ? comparabilityIssues(s.last, c).filter((t) => !/^Aparelhos diferentes|^Métodos diferentes/.test(t)) : [];
    s.points.push({ date: c.date || a.date, value, context: `Avaliação v${a.version}`, ...(caveats.length ? { caveats } : {}) });
    s.last = c;
  };
  for (const { a, c } of sorted) {
    const inst = instrumentLabel(c);
    for (const m of COMPOSITION_METRICS) {
      const v = c.values[m.key];
      if (v === null) continue;
      const label = m.key === "phaseAngle" ? `${phaseAngleName(c.phaseAngleKhz)} (aparelho)` : m.label;
      add(c, a, `${m.key}|corpo_inteiro|aparelho${m.key === "phaseAngle" ? `|${c.phaseAngleKhz}` : ""}`, { metric: m.key, label, unit: m.unit, segment: "corpo_inteiro", source: "aparelho", sourceLabel: "Valor do aparelho", instrument: inst }, v);
    }
    for (const s of c.segmental) {
      if (s.value === null) continue;
      const m = METRIC_BY_KEY.get(s.metric)!;
      add(c, a, `${s.metric}|${s.segment}|aparelho`, { metric: s.metric, label: `${m.label}, ${SEGMENT_LABEL[s.segment].toLowerCase()}`, unit: m.unit, segment: s.segment, source: "aparelho", sourceLabel: "Valor do aparelho", instrument: inst }, s.value);
    }
    for (const p of phaseAngles(c)) {
      add(c, a, `phaseAngle|${p.segment}|calc|${p.frequencyKhz}`, { metric: "phaseAngle", label: phaseAngleName(p.frequencyKhz, p.segment), unit: "°", segment: p.segment, source: "calculado", sourceLabel: "Calculado pelo site: atan2(Xc, R)", instrument: inst }, p.degrees);
    }
    for (const calc of c.calculations) {
      const eq = equationById(calc.equationId);
      add(c, a, `${calc.metric}|corpo_inteiro|eq|${calc.equationId}@${calc.equationVersion}`, {
        metric: calc.metric,
        label: eq?.output.label ?? METRIC_BY_KEY.get(calc.metric)?.label ?? calc.metric,
        unit: calc.unit,
        segment: "corpo_inteiro",
        source: "calculado",
        sourceLabel: `Estimativa: ${calculationLabel(calc)}`,
        instrument: inst,
      }, calc.value);
    }
  }
  const order = new Map(COMPOSITION_METRICS.map((m, i) => [m.key as string, i]));
  const segOrder = Object.keys(SEGMENT_LABEL);
  return Array.from(map.values())
    .map(({ last: _last, ...s }) => s)
    .sort((x, y) =>
      order.get(x.metric)! - order.get(y.metric)! ||
      segOrder.indexOf(x.segment) - segOrder.indexOf(y.segment) ||
      x.source.localeCompare(y.source) ||
      x.label.localeCompare(y.label) ||
      x.instrument.localeCompare(y.instrument),
    );
}

export interface CompositionHistoryRow {
  date: ISODate;
  time: string;
  version: number;
  instrument: string;
  setup: string;
  responsible: string;
  sources: string[];
  changes: string[];
}

export function compositionHistory(assessments: Dated[]): CompositionHistoryRow[] {
  const list = [...assessments]
    .map((a) => ({ a, c: compositionOf(a.blocks) }))
    .filter((x) => hasCompositionData(x.c))
    .sort((x, y) => (x.c.date || x.a.date).localeCompare(y.c.date || y.a.date));
  return list.map(({ a, c }, i) => {
    const sources: string[] = [];
    if (COMPOSITION_METRICS.some((m) => c.values[m.key] !== null) || c.segmental.some((s) => s.value !== null)) sources.push("valores do aparelho");
    if (phaseAngles(c).length) sources.push("ângulo de fase calculado de R e Xc");
    for (const calc of c.calculations) sources.push(`estimativa por ${calculationLabel(calc)}`);
    if (!sources.length && c.raw.length) sources.push("só dados brutos, sem cálculo");
    const prev = list[i - 1]?.c;
    return {
      date: c.date || a.date,
      time: c.conditions.time,
      version: a.version,
      instrument: instrumentLabel(c),
      setup: setupLabel(c),
      responsible: c.responsible?.name || "não registrado",
      sources,
      changes: prev ? [...comparabilityIssues(prev, c), ...conditionDifferences(prev, c).map((d) => `Condição diferente: ${d}.`)] : [],
    };
  });
}

export function metricName(c: BodyComposition, metric: CompositionMetric): string {
  const m = METRIC_BY_KEY.get(metric)!;
  const base = metric === "phaseAngle" ? `${phaseAngleName(c.phaseAngleKhz)} (aparelho)` : m.label;
  const own = c.labels[metric]?.trim();
  return own && own.toLowerCase() !== m.label.toLowerCase() ? `${base} — no laudo: “${own}”` : base;
}

export function formatCompositionValue(metric: CompositionMetric, v: number | null): string {
  if (v === null) return "não medido";
  const m = METRIC_BY_KEY.get(metric)!;
  if (m.unit === "nível do aparelho") return `nível ${v.toLocaleString("pt-BR")}`;
  return m.unit === "°" ? `${v.toLocaleString("pt-BR")}°` : `${v.toLocaleString("pt-BR")} ${m.unit}`;
}
