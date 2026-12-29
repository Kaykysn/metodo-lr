import assert from "node:assert/strict";
import { missingCents, parseReais, reaisInput } from "../src/lib/domain/money";
import { monthlyAdherence, prescribedById } from "../src/lib/domain/adherence";
import type { ExecutionLog, TrainingPlan } from "../src/lib/domain/types";

let n = 0;
const ok = (m: string) => console.log(`✓ ${++n}. ${m}`);

for (const [t, c] of [["320", 32000], ["320,00", 32000], ["320,5", 32050], ["320.50", 32050], ["1.320,00", 132000], ["1.320", 132000], ["R$ 1.320,07", 132007], ["0,05", 5], [" 12 ", 1200]] as const) {
  assert.equal(parseReais(t), c, t);
}
for (const t of ["", "abc", "-10", "1,234", "3,2,0", "1.32,00"]) assert.equal(parseReais(t), null, t);
ok("“320” vale R$ 320,00, e texto que não é valor é recusado");

for (const c of [5, 320, 32000, 132007]) assert.equal(parseReais(reaisInput(c)), c);
assert.equal(reaisInput(31680), "316,80");
assert.equal(missingCents({ valueCents: 32000, paidValueCents: 320 }), 31680);
assert.equal(missingCents({ valueCents: 32000, paidValueCents: null }), 32000);
ok("O campo já vem com o que falta pagar");

const plan = (id: string, freq: number, startDate: string, weeks: number, status = "published") =>
  ({ id, startDate, weeks, frequencyPerWeek: freq, versions: [
    { id: `${id}-v1`, status: "superseded", sessions: [{ items: [{ id: `${id}-antigo`, exerciseId: "x", exerciseName: "Antigo" }] }] },
    { id: `${id}-v2`, status, sessions: [{ items: [{ id: `${id}-item`, exerciseId: "x", exerciseName: id }] }] },
  ] }) as unknown as TrainingPlan;
const log = (v: string, date: string, completed = true) => ({ planVersionId: v, date, completed }) as unknown as ExecutionLog;
const plans = [plan("forca", 2, "2026-12-07", 8), plan("pilates", 1, "2026-12-01", 2), plan("rascunho", 5, "2026-12-01", 8, "draft")];

const r = monthlyAdherence(plans, [
  log("forca-v1", "2026-12-07"), log("forca-v2", "2026-12-07"), log("forca-v2", "2026-12-09"), log("pilates-v2", "2026-12-07"),
  log("forca-v2", "2026-12-10", false), log("forca-v2", "2026-11-30"), log("rascunho-v2", "2026-12-08"),
], "2026-12");
assert.deepEqual(r, { done: 3, planned: 9 });
assert.deepEqual(monthlyAdherence(plans, [], ""), { done: 0, planned: 0 });
ok("Sessões somam todos os treinos liberados, inclusive dois no mesmo dia");

assert.equal(prescribedById(plans).get("pilates-item")?.exerciseName, "pilates");
assert.equal(prescribedById(plans).get("forca-antigo")?.exerciseName, "Antigo");
ok("O exercício é achado em qualquer treino e versão");

console.log(`\n${n} testes de mensalidade e evolução passaram.`);
