import type { Assessment } from "./types";
import { evaluateTriage } from "./triage";
import { COMPOSITION_METRICS, calculationLabel, compositionOf, formatCompositionValue, hasCompositionData, instrumentLabel, phaseAngleName, phaseAngles, setupLabel } from "./body-composition";

export interface CompareLine {
  section: "Contexto" | "Triagem" | "Sintomas" | "Medidas" | "Composição corporal" | "Metas";
  label: string;
  a: string;
  b: string;
  changed: boolean;
}

const TRIAGE_TEXT = {
  incomplete: "Incompleta",
  urgent: "Sinal de urgência registrado",
  refer: "Encaminhamento indicado",
  none_reported: "Nenhum sinal relatado",
} as const;

const NOT_RECORDED = "não registrado nesta avaliação";
const num = (v: number) => v.toLocaleString("pt-BR");

export function compareAssessments(a: Assessment, b: Assessment, regionLabel: (id: string) => string = (id) => id): CompareLine[] {
  if (a.traineeId !== b.traineeId) throw new Error("Só é possível comparar avaliações do mesmo aluno.");
  const lines: CompareLine[] = [];
  const push = (section: CompareLine["section"], label: string, va: string, vb: string) => lines.push({ section, label, a: va, b: vb, changed: va !== vb });

  const ea = a.blocks.essentials;
  const eb = b.blocks.essentials;
  push("Contexto", "Objetivo", ea.goal || "não informado", eb.goal || "não informado");
  push("Contexto", "Disponibilidade", ea.weeklyAvailability === null ? "não informada" : `${ea.weeklyAvailability}x por semana`, eb.weeklyAvailability === null ? "não informada" : `${eb.weeklyAvailability}x por semana`);
  push("Contexto", "Tempo por sessão", ea.sessionMinutes === null ? "não informado" : `${ea.sessionMinutes} min`, eb.sessionMinutes === null ? "não informado" : `${eb.sessionMinutes} min`);

  const ta = evaluateTriage(a.blocks.safety);
  const tb = evaluateTriage(b.blocks.safety);
  push("Triagem", "Resultado da triagem", TRIAGE_TEXT[ta.status], TRIAGE_TEXT[tb.status]);

  const symA = new Map(a.blocks.complaint.symptoms.map((s) => [s.regionId, s]));
  const symB = new Map(b.blocks.complaint.symptoms.map((s) => [s.regionId, s]));
  const regions = Array.from(new Set(Array.from(symA.keys()).concat(Array.from(symB.keys())))).sort();
  const symText = (s: (typeof a.blocks.complaint.symptoms)[number] | undefined) => (!s ? NOT_RECORDED : s.intensity === null ? "intensidade não informada" : `${s.intensity}/10`);
  if (!regions.length) push("Sintomas", "Regiões com sintoma", "nenhuma marcada", "nenhuma marcada");
  for (const r of regions) push("Sintomas", regionLabel(r), symText(symA.get(r)), symText(symB.get(r)));

  type T = (typeof a.blocks.functional.tests)[number];
  const key = (t: T) => `${t.name.trim().toLowerCase()}|${t.unit.trim().toLowerCase()}`;
  const testsA = new Map(a.blocks.functional.tests.filter((t) => t.name.trim()).map((t) => [key(t), t]));
  const testsB = new Map(b.blocks.functional.tests.filter((t) => t.name.trim()).map((t) => [key(t), t]));
  const keys = Array.from(new Set(Array.from(testsA.keys()).concat(Array.from(testsB.keys())))).sort();
  const testText = (t: T | undefined) => (!t ? NOT_RECORDED : t.value === null ? `sem resultado (${fmtDate(t.date)})` : `${num(t.value)} ${t.unit} (${fmtDate(t.date)})`);
  if (!keys.length) push("Medidas", "Testes funcionais", "nenhum registrado", "nenhum registrado");
  for (const k of keys) {
    const ref = testsA.get(k) ?? testsB.get(k)!;
    push("Medidas", `${ref.name.trim()} (${ref.unit.trim() || "sem unidade"})`, testText(testsA.get(k)), testText(testsB.get(k)));
  }

  const ca = compositionOf(a.blocks);
  const cb = compositionOf(b.blocks);
  if (!hasCompositionData(ca) && !hasCompositionData(cb)) {
    push("Composição corporal", "Composição corporal", "não medida", "não medida");
  } else {
    const inst = (c: typeof ca, x: Assessment) => (hasCompositionData(c) ? `${instrumentLabel(c)} (${fmtDate(c.date || x.date)})` : "não medida");
    push("Composição corporal", "Método e aparelho", inst(ca, a), inst(cb, b));
    push("Composição corporal", "Ficha técnica", hasCompositionData(ca) ? setupLabel(ca) : "não medida", hasCompositionData(cb) ? setupLabel(cb) : "não medida");
    for (const m of COMPOSITION_METRICS) {
      if (ca.values[m.key] === null && cb.values[m.key] === null) continue;
      const t = (c: typeof ca) => (!hasCompositionData(c) ? NOT_RECORDED : formatCompositionValue(m.key, c.values[m.key]));
      const unit = m.key === "phaseAngle" ? `${m.unit}, aparelho` : m.unit;
      push("Composição corporal", `${m.label} (${unit})`, t(ca), t(cb));
    }
    const angleMap = (c: typeof ca) => new Map(phaseAngles(c).map((p) => [`${p.frequencyKhz}|${p.segment}`, p]));
    const aa = angleMap(ca);
    const ab = angleMap(cb);
    for (const k of Array.from(new Set([...aa.keys(), ...ab.keys()])).sort()) {
      const ref = aa.get(k) ?? ab.get(k)!;
      const t = (m: Map<string, { degrees: number }>, c: typeof ca) => (!hasCompositionData(c) ? NOT_RECORDED : m.has(k) ? `${m.get(k)!.degrees.toLocaleString("pt-BR")}°` : "não calculado");
      push("Composição corporal", `${phaseAngleName(ref.frequencyKhz, ref.segment)} (calculado de R e Xc)`, t(aa, ca), t(ab, cb));
    }
    const calcMap = (c: typeof ca) => new Map(c.calculations.map((x) => [x.equationId, x]));
    const qa = calcMap(ca);
    const qb = calcMap(cb);
    for (const id of Array.from(new Set([...qa.keys(), ...qb.keys()]))) {
      const t = (m: typeof qa, c: typeof ca) => {
        if (!hasCompositionData(c)) return NOT_RECORDED;
        const x = m.get(id);
        return x ? `${formatCompositionValue(x.metric, x.value)} (versão ${x.equationVersion})` : "não calculada";
      };
      push("Composição corporal", `Estimativa: ${calculationLabel(qa.get(id) ?? qb.get(id)!).replace(/, versão.*$/, "")}`, t(qa, ca), t(qb, cb));
    }
  }

  const goals = (x: Assessment) => x.blocks.synthesis.goals.filter((g) => g.trim()).join("; ") || "nenhuma definida";
  push("Metas", "Metas", goals(a), goals(b));
  return lines;
}

function fmtDate(iso: string) {
  if (!iso) return "sem data";
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}
