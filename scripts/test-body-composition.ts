import assert from "node:assert/strict";
import {
  KYLE_2001,
  calculate,
  calculationIsStale,
  checkEquation,
  comparabilityIssues,
  comparabilityWarning,
  compositionHistory,
  compositionOf,
  compositionProblems,
  compositionSeries,
  conditionDifferences,
  deviceLabel,
  emptyComposition,
  formatCompositionValue,
  hasCompositionData,
  instrumentKey,
  kyle2001,
  metricName,
  phaseAngleDegrees,
  phaseAngleName,
  phaseAngles,
  type BodyComposition,
} from "../src/lib/domain/body-composition";
import { compareAssessments } from "../src/lib/domain/assessment-compare";
import { buildSeed, emptyBlocks } from "../src/lib/data/seed";
import type { Assessment } from "../src/lib/domain/types";

let n = 0;
const ok = (m: string) => console.log(`✓ ${++n}. ${m}`);

const comp = (p: Partial<BodyComposition> & { v?: Partial<BodyComposition["values"]> }): BodyComposition => {
  const base = emptyComposition();
  const { v, ...rest } = p;
  return { ...base, ...rest, values: { ...base.values, ...(p.values ?? {}), ...v } };
};
const raw = (frequencyKhz: number | null, segment: BodyComposition["raw"][number]["segment"], r: number | null, xc: number | null, id = `rw_${frequencyKhz}_${segment}`) => ({ id, frequencyKhz, segment, resistanceOhm: r, reactanceOhm: xc });

const old = emptyBlocks();
delete old.composition;
assert.deepEqual(compositionOf(old), emptyComposition());
assert.equal(hasCompositionData(compositionOf(old)), false);
const v1 = compositionOf({ composition: { method: "bioimpedancia", device: "Balança X 200", date: "2026-10-01", conditions: { fasting: { state: "yes" }, hydration: "habitual", time: "07:00", exerciseBefore: { state: "no" } }, values: { weightKg: 70, fatPercent: 22.5 }, note: "antiga" } as never });
assert.equal(v1.model, "Balança X 200", "o texto livre do aparelho antigo vira o modelo");
assert.equal(v1.manufacturer, "");
assert.equal(v1.technology, "nao_informado");
assert.equal(v1.configuration, "nao_informada");
assert.deepEqual(v1.frequenciesKhz, []);
assert.equal(v1.protocol, "");
assert.equal(v1.responsible, null);
assert.deepEqual([v1.values.weightKg, v1.values.fatPercent, v1.values.fatMassKg], [70, 22.5, null], "valores antigos preservados; medida nova fica vazia");
assert.deepEqual(v1.raw, []);
assert.deepEqual(v1.calculations, []);
const broken = compositionOf({ composition: { method: "raio-x", device: 42, technology: "laser", values: { weightKg: "70", fatPercent: 22.5, bmrKcal: NaN }, conditions: { time: "7h", fasting: { state: "talvez" } }, raw: [{ frequencyKhz: "50", resistanceOhm: 500 }], calculations: [{ equationId: "x" }] } as never });
assert.equal(broken.method, "nao_informado");
assert.equal(broken.technology, "nao_informado");
assert.equal(deviceLabel(broken), "");
assert.equal(broken.values.weightKg, null, "texto não vira número");
assert.equal(broken.values.fatPercent, 22.5);
assert.equal(broken.values.bmrKcal, null, "NaN não vira medida");
assert.equal(broken.conditions.time, "");
assert.equal(broken.conditions.fasting.state, "unanswered");
assert.equal(broken.raw[0].frequencyKhz, null, "frequência em texto fica vazia, não vira número");
assert.equal(broken.raw[0].reactanceOhm, null);
assert.deepEqual(broken.calculations, [], "cálculo sem valor é descartado");
ok("Dados antigos e malformados são lidos sem erro e sem inventar valores");

assert.equal(formatCompositionValue("weightKg", null), "não medido");
assert.equal(formatCompositionValue("weightKg", 0), "0 kg");
assert.equal(formatCompositionValue("visceralFat", 7), "nível 7");
assert.equal(formatCompositionValue("fatPercent", 22.5), "22,5 %");
assert.equal(formatCompositionValue("phaseAngle", 6.2), "6,2°");
const labeled = comp({ v: { leanMassKg: 50 }, labels: { leanMassKg: "Massa magra" } });
assert.equal(metricName(labeled, "leanMassKg"), "Massa livre de gordura (MLG) — no laudo: “Massa magra”");
assert.equal(metricName(comp({ v: { phaseAngle: 6 }, phaseAngleKhz: 50 }), "phaseAngle"), "Ângulo de fase a 50 kHz (aparelho)");
ok("Vazio aparece como “não medido”; o nome do laudo e a frequência do ângulo aparecem");

const onlyDevice = comp({ method: "bioimpedancia", technology: "frequencia_unica", configuration: "pe_pe", frequenciesKhz: [50], manufacturer: "Marca A", model: "M1", v: { weightKg: 70, heightCm: 175, fatPercent: 20, leanMassKg: 56, muscleMassKg: 31 } });
assert.ok(hasCompositionData(onlyDevice));
assert.deepEqual(compositionProblems(onlyDevice).filter((p) => p.level === "erro"), []);
const noRaw = checkEquation(onlyDevice);
assert.equal(noRaw.ok, false);
assert.ok(!noRaw.ok && noRaw.reasons.some((r) => /Faltam R e Xc a 50 kHz/.test(r)));
assert.ok(!noRaw.ok && noRaw.reasons.some((r) => /mão-pé/.test(r)), "configuração pé-pé não atende à equação");
assert.equal(calculate(onlyDevice), null);
ok("Aparelho sem R/Xc: salva os resultados e explica por que não há cálculo");

assert.ok(Math.abs(phaseAngleDegrees(500, 60) - 6.8428) < 1e-3);
assert.ok(Math.abs(phaseAngleDegrees(560, 62) - 6.3177) < 1e-3);
const seg = comp({
  method: "bioimpedancia",
  technology: "multifrequencia",
  configuration: "segmentar",
  frequenciesKhz: [5, 50, 250],
  raw: [raw(5, "corpo_inteiro", 620, 30), raw(50, "corpo_inteiro", 560, 62), raw(250, "corpo_inteiro", 500, 40), raw(50, "braco_direito", 280, 30), raw(50, "perna_esquerda", null, 25), raw(50, "tronco", 0, 10)],
  segmental: [{ id: "sg1", metric: "leanMassKg", segment: "braco_direito", value: 2.6, reportLabel: "Massa magra BD" }, { id: "sg2", metric: "fatMassKg", segment: "perna_esquerda", value: 3.1, reportLabel: "" }],
});
const angles = phaseAngles(seg);
assert.deepEqual(angles.map((a) => [a.frequencyKhz, a.segment, a.degrees]), [[5, "corpo_inteiro", 2.8], [50, "corpo_inteiro", 6.3], [250, "corpo_inteiro", 4.6], [50, "braco_direito", 6.1]], "leitura sem R, ou com R zero, não gera ângulo");
assert.equal(phaseAngleName(50), "Ângulo de fase a 50 kHz");
assert.equal(phaseAngleName(250, "braco_direito"), "Ângulo de fase a 250 kHz, braço direito");
const segProblems = compositionProblems(seg);
assert.ok(segProblems.some((p) => p.level === "erro" && /R precisa ser maior que zero/.test(p.text)));
assert.ok(segProblems.some((p) => p.level === "aviso" && /falta R/.test(p.text)));
ok("Multifrequência segmentar: ângulo por frequência e segmento, leituras incompletas apontadas");

assert.equal(kyle2001({ sex: "masculino", heightCm: 175, weightKg: 70, resistanceOhm: 500, reactanceOhm: 60 }), 55.8);
assert.equal(kyle2001({ sex: "feminino", heightCm: 165, weightKg: 64.2, resistanceOhm: 560, reactanceOhm: 62 }), 44);
assert.equal(KYLE_2001.frequencyKhz, 50);
assert.equal(KYLE_2001.configuration, "mao_pe");
assert.match(KYLE_2001.reference, /Nutrition\. 2001;17\(3\):248–253/);
assert.equal(KYLE_2001.doi, "10.1016/s0899-9007(00)00553-0");
const eligible = comp({
  method: "bioimpedancia",
  configuration: "mao_pe",
  frequenciesKhz: [50],
  subject: { sex: "feminino", ageYears: 38, healthyAdult: { state: "yes" } },
  raw: [raw(50, "corpo_inteiro", 560, 62)],
  v: { weightKg: 64.2, heightCm: 165 },
});
const okCheck = checkEquation(eligible);
assert.ok(okCheck.ok && okCheck.value === 44);
const calc = calculate(eligible, KYLE_2001, new Date("2027-01-28T10:00:00Z"))!;
assert.deepEqual([calc.equationId, calc.equationVersion, calc.metric, calc.unit, calc.value], ["kyle-2001-mlg", "1", "leanMassKg", "kg", 44]);
assert.deepEqual(calc.inputs, { heightCm: 165, weightKg: 64.2, resistanceOhm: 560, reactanceOhm: 62, sex: "feminino", ageYears: 38, frequencyKhz: 50 });
ok("Kyle 2001 calcula a MLG e guarda equação, versão e entradas");

const reasons = (c: BodyComposition) => {
  const r = checkEquation(c);
  return r.ok ? [] : r.reasons;
};
assert.ok(reasons({ ...eligible, raw: [raw(100, "corpo_inteiro", 520, 58)] }).some((r) => /50 kHz/.test(r)), "outra frequência");
assert.ok(reasons({ ...eligible, raw: [raw(50, "braco_direito", 280, 30)] }).some((r) => /corpo inteiro/.test(r)), "segmento em vez de corpo inteiro");
assert.ok(reasons({ ...eligible, configuration: "nao_informada" }).some((r) => /Informe a configuração/.test(r)));
assert.ok(reasons({ ...eligible, subject: { ...eligible.subject, ageYears: 19 } }).some((r) => /22 a 94 anos/.test(r)));
assert.ok(reasons({ ...eligible, subject: { ...eligible.subject, ageYears: 95 } }).some((r) => /22 a 94 anos/.test(r)));
assert.ok(reasons({ ...eligible, values: { ...eligible.values, weightKg: 100 } }).some((r) => /IMC calculado \(36,7\)/.test(r)));
assert.ok(reasons({ ...eligible, values: { ...eligible.values, weightKg: 45 } }).some((r) => /IMC calculado \(16,5\)/.test(r)));
assert.ok(reasons({ ...eligible, subject: { ...eligible.subject, sex: "nao_informado" } }).some((r) => /Falta o sexo/.test(r)));
assert.ok(reasons({ ...eligible, subject: { ...eligible.subject, healthyAdult: { state: "no" } } }).some((r) => /não se aplica/.test(r)));
assert.ok(reasons({ ...eligible, subject: { ...eligible.subject, healthyAdult: { state: "unanswered" } } }).some((r) => /Confirme/.test(r)));
assert.ok(reasons({ ...eligible, method: "dobras" }).some((r) => /bioimpedância/.test(r)));
assert.equal(reasons({ ...eligible, values: { ...eligible.values, heightCm: null, weightKg: null } }).filter((r) => /Falta a estatura|Falta o peso/.test(r)).length, 2, "mostra todos os motivos, não só o primeiro");
assert.equal(reasons({ ...eligible, subject: { ...eligible.subject, ageYears: 22 } }).length, 0, "limites da população incluídos");
ok("Frequência, segmento, configuração, idade, IMC, sexo e saúde fora da validação bloqueiam o cálculo com explicação");

const withCalc: BodyComposition = { ...eligible, calculations: [calc] };
assert.equal(calculationIsStale(withCalc, calc), false);
const changed: BodyComposition = { ...withCalc, raw: [raw(50, "corpo_inteiro", 540, 62)] };
assert.equal(calculationIsStale(changed, calc), true);
assert.ok(compositionProblems(changed).some((p) => /mudaram depois do cálculo/.test(p.text)));
const roundTrip = compositionOf({ composition: JSON.parse(JSON.stringify(withCalc)) });
assert.deepEqual(roundTrip.calculations, [calc], "valor e versão da equação sobrevivem ao salvar e ler");
ok("Valor calculado preserva a versão da equação e avisa quando fica desatualizado");

const incoherent = comp({ method: "bioimpedancia", v: { weightKg: 70, fatPercent: 20, leanMassKg: 50, muscleMassKg: 55, fatMassKg: 14, bodyWaterL: 40, bodyWaterPercent: 70 } });
const texts = compositionProblems(incoherent).map((p) => p.text).join("\n");
assert.match(texts, /não fecham entre si/);
assert.match(texts, /não somam o peso/);
assert.match(texts, /Massa muscular maior que a massa livre de gordura/);
assert.match(texts, /litros e em % não batem/);
const units = compositionProblems(comp({ method: "bioimpedancia", frequenciesKhz: [5000], raw: [raw(50, "corpo_inteiro", 56, 600), raw(50, "corpo_inteiro", 500, 50, "dup"), raw(null, "tronco", 30, 3)], v: { phaseAngle: 6 } })).map((p) => `${p.level}: ${p.text}`).join("\n");
assert.match(units, /erro: Frequência de 5\.000 kHz/);
assert.match(units, /aviso: Leitura 1: Xc maior que R/);
assert.match(units, /aviso: Leitura 1: R de corpo inteiro costuma ficar entre 200 e 1\.500 Ω/);
assert.match(units, /erro: Leitura 2: já existe outra leitura a 50 kHz/);
assert.match(units, /erro: Leitura 3: informe a frequência/);
assert.match(units, /frequência do ângulo de fase/);
assert.deepEqual(compositionProblems(comp({ method: "bioimpedancia", v: { weightKg: 70, fatPercent: 20, leanMassKg: 56, fatMassKg: 14, muscleMassKg: 31, bodyWaterL: 41, bodyWaterPercent: 58.6 } })), [], "laudo coerente não gera aviso");
ok("Unidades, faixas e coerência entre medidas são conferidas");

const inbody = comp({ method: "bioimpedancia", manufacturer: "InBody", model: "270", v: { fatPercent: 25 } });
const inbody2 = comp({ method: "bioimpedancia", manufacturer: " inbody ", model: "  270 ", v: { fatPercent: 23 } });
const tanita = comp({ method: "bioimpedancia", manufacturer: "Tanita", model: "BC-601", v: { fatPercent: 21 } });
const dobras = comp({ method: "dobras", protocol: "Jackson-Pollock 7", v: { fatPercent: 20 } });
const semAparelho = comp({ method: "bioimpedancia", v: { fatPercent: 24 } });
assert.equal(instrumentKey(inbody), instrumentKey(inbody2));
assert.equal(comparabilityWarning(inbody, inbody2), null);
assert.match(comparabilityWarning(inbody, tanita) ?? "", /Aparelhos diferentes \(InBody 270 e Tanita BC-601\)/);
assert.match(comparabilityWarning(inbody, dobras) ?? "", /Métodos diferentes/);
assert.match(comparabilityWarning(inbody, semAparelho) ?? "", /não informado/);
assert.equal(comparabilityWarning(inbody, emptyComposition()), null, "sem medição de um lado não há o que comparar");
const sf = { ...inbody, technology: "frequencia_unica" as const, configuration: "pe_pe" as const, frequenciesKhz: [50], protocol: "Jejum 4 h" };
const mf = { ...inbody2, technology: "multifrequencia" as const, configuration: "segmentar" as const, frequenciesKhz: [5, 50, 500], protocol: "Jejum 2 h" };
const issues = comparabilityIssues(sf, mf).join("\n");
assert.match(issues, /Tecnologias diferentes/);
assert.match(issues, /Configurações diferentes/);
assert.match(issues, /Frequências diferentes \(50 kHz e 5 kHz, 50 kHz, 500 kHz\)/);
assert.match(issues, /Protocolos diferentes/);
assert.match(comparabilityIssues(sf, { ...sf, protocol: "" }).join(), /Protocolo informado em só uma/);
const eqV2 = { ...calc, equationVersion: "2" };
assert.match(comparabilityIssues({ ...withCalc, manufacturer: "A", model: "1" }, { ...withCalc, manufacturer: "A", model: "1", calculations: [eqV2] }).join(), /equações ou versões diferentes/);
ok("Trocas de aparelho, tecnologia, configuração, frequência, protocolo ou equação viram ressalva");

const jejum = comp({ ...inbody, conditions: { fasting: { state: "yes" }, hydration: "habitual", time: "07:00", exerciseBefore: { state: "no" } } });
const almoco = comp({ ...inbody2, conditions: { fasting: { state: "no" }, hydration: "abaixo", time: "13:30", exerciseBefore: { state: "yes" } } });
assert.deepEqual(conditionDifferences(jejum, almoco), ["jejum", "hidratação", "exercício antes da medição", "horário (mais de 2 h de diferença)"]);
assert.deepEqual(conditionDifferences(jejum, inbody2), [], "condição não informada não conta como diferente");
ok("Diferenças de jejum, hidratação, exercício e horário são apontadas");

const seed = buildSeed();
const a142 = seed.assessments.find((a) => a.id === "av_0142_1")!;
const mk = (version: number, date: string, c: BodyComposition): Assessment => ({ ...a142, id: `av_${version}`, version, date, blocks: { ...emptyBlocks(), composition: c } });
const history = [
  mk(3, "2027-05-01", comp({ ...inbody2, protocol: "Jejum 2 h", v: { fatPercent: 23, weightKg: 70 } })),
  mk(1, "2027-01-10", comp({ ...inbody, protocol: "Jejum 4 h", v: { fatPercent: 25, weightKg: 72 } })),
  mk(2, "2027-03-05", comp({ ...tanita, v: { fatPercent: 21 } })),
  mk(4, "2027-06-01", comp({ ...inbody, date: "2027-05-28", protocol: "Jejum 2 h", v: { fatPercent: 22.4 } })),
  mk(5, "2027-07-01", comp({ ...eligible, manufacturer: "Marca B", model: "Z", calculations: [calc] })),
];
const series = compositionSeries(history);
const fat = series.filter((s) => s.metric === "fatPercent");
assert.equal(fat.length, 2, "InBody e Tanita ficam em gráficos separados");
const fatInbody = fat.find((s) => /inbody/i.test(s.instrument))!;
assert.deepEqual(fatInbody.points.map((p) => [p.date, p.value]), [["2027-01-10", 25], ["2027-05-01", 23], ["2027-05-28", 22.4]], "data da medição prevalece sobre a da avaliação");
assert.match(fatInbody.points[1].caveats?.join() ?? "", /Protocolos diferentes/, "troca de protocolo fica anotada no ponto");
assert.equal(fatInbody.points[2].caveats, undefined, "mesmo protocolo, sem ressalva");
assert.equal(series[0].metric, "weightKg", "ordem das medidas segue a lista");
const lean = series.filter((s) => s.metric === "leanMassKg");
assert.deepEqual(lean.map((s) => [s.source, s.sourceLabel]), [["calculado", "Estimativa: Kyle et al. 2001 (Genebra), versão 1"]]);
const phase = series.find((s) => s.metric === "phaseAngle")!;
assert.deepEqual([phase.label, phase.source, phase.points[0].value], ["Ângulo de fase a 50 kHz", "calculado", 6.3]);
assert.equal(series.some((s) => s.metric === "muscleMassKg"), false, "medida sem dado não gera gráfico");
assert.equal(compositionSeries([mk(1, "2027-01-01", emptyComposition())]).length, 0);
const rows = compositionHistory(history);
assert.deepEqual(rows.map((r) => r.version), [1, 2, 3, 4, 5]);
assert.match(rows[1].changes.join(), /Aparelhos diferentes/);
assert.deepEqual(rows[4].sources, ["valores do aparelho", "ângulo de fase calculado de R e Xc", "estimativa por Kyle et al. 2001 (Genebra), versão 1"]);
assert.match(rows[4].setup, /configuração: mão-pé.*frequências: 50 kHz/);
ok("Evolução separa aparelho, segmento e origem; o histórico mostra a origem e as trocas");

const older = { ...history[1], blocks: old };
const lines = compareAssessments(older, history[0]).filter((l) => l.section === "Composição corporal");
assert.deepEqual(lines.find((l) => l.label === "Gordura corporal (%)"), { section: "Composição corporal", label: "Gordura corporal (%)", a: "não registrado nesta avaliação", b: "23 %", changed: true });
assert.equal(lines.some((l) => l.label.startsWith("Massa muscular")), false, "medida ausente nas duas fica de fora");
const none = compareAssessments(older, { ...older, id: "x" }).filter((l) => l.section === "Composição corporal");
assert.deepEqual(none.map((l) => [l.a, l.b]), [["não medida", "não medida"]]);
const calcLines = compareAssessments(history[2], history[4]).filter((l) => l.section === "Composição corporal");
assert.deepEqual(calcLines.find((l) => l.label === "Ângulo de fase a 50 kHz (calculado de R e Xc)")?.b, "6,3°");
assert.deepEqual(calcLines.find((l) => l.label.startsWith("Estimativa: Kyle"))?.b, "44 kg (versão 1)");
ok("Comparação separa aparelho e cálculo e trata avaliação antiga como “não medida”");

const demo = compositionOf(a142.blocks);
assert.equal(demo.method, "bioimpedancia");
assert.ok(hasCompositionData(demo));
assert.deepEqual(compositionProblems(demo).filter((p) => p.level === "erro"), []);
const demoCheck = checkEquation(demo);
assert.ok(demoCheck.ok, "a demonstração atende às condições da equação");
ok("Avaliação de demonstração traz composição com aparelho, protocolo e R/Xc");

console.log(`\n${n} testes da composição corporal passaram.`);
