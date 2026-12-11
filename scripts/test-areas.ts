import assert from "node:assert/strict";
import { DemoRepository } from "../src/lib/data/repository";
import { DEMO_ACTORS } from "../src/lib/data/seed";
import {
  DEFAULT_RULES,
  approvalBlocker,
  approvalsUnderRule,
  areaRequestProblem,
  canReadArea,
  canUseArea,
  isAreaProfessional,
  muscleGroupsOf,
  normalizeRegistry,
  pilatesModalitiesOf,
} from "../src/lib/domain/professional-areas";
import { EXERCISES } from "../src/lib/domain/exercise-library";
import { copySessions, createDraftFromAssessment, latest, practitionerView } from "../src/lib/domain/plans";
import { loadProgression } from "../src/lib/domain/load-progression";
import type { Actor } from "../src/lib/domain/types";

class MemStorage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  key(i: number) { return Array.from(this.m.keys())[i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}

let n = 0;
const ok = (m: string) => console.log(`✓ ${++n}. ${m}`);
const actor = (id: string): Actor => DEMO_ACTORS.find((a) => a.id === id)!;
const rejects = async (p: Promise<unknown>, re: RegExp) => {
  await assert.rejects(p, (e: Error) => re.test(e.message));
};

async function main() {
  assert.equal(normalizeRegistry("012345g"), "012345-G");
  assert.equal(normalizeRegistry(" 12.345 / g "), "12345-G");
  assert.equal(normalizeRegistry("98765"), "98765");
  const base = { area: "pilates" as const, profession: "educacao_fisica" as const, council: "CREF" as const, registryNumber: "012345-G", registryUf: "RJ", note: "" };
  assert.equal(areaRequestProblem(base), null);
  assert.match(areaRequestProblem({ ...base, council: "CREFITO" }) ?? "", /CREF/);
  assert.match(areaRequestProblem({ ...base, registryNumber: "" }) ?? "", /número do registro/);
  assert.match(areaRequestProblem({ ...base, registryNumber: "12-34" }) ?? "", /inválido/);
  assert.match(areaRequestProblem({ ...base, registryUf: "XX" }) ?? "", /UF/);
  assert.match(areaRequestProblem({ ...base, profession: "fisioterapia" }) ?? "", /CREFITO/);
  ok("Número do registro normalizado; conselho, número e UF validados por profissão");

  for (const r of DEFAULT_RULES.filter((x) => x.active)) {
    assert.ok(r.legalBasis && /^https:\/\//.test(r.sourceUrl ?? "") && r.verifiedOn, `regra ativa ${r.id} tem base, link e data`);
  }
  assert.equal(approvalBlocker(DEFAULT_RULES, { area: "musculacao", profession: "educacao_fisica", council: "CREF", registryNumber: "1", registryUf: "RJ" }), null);
  assert.match(approvalBlocker(DEFAULT_RULES, { area: "pilates", profession: "fisioterapia", council: "CREFITO", registryNumber: "1-F", registryUf: "RJ" }) ?? "", /desativada/);
  assert.match(approvalBlocker(DEFAULT_RULES, { area: "pilates", profession: "outra", council: null, registryNumber: null, registryUf: null }) ?? "", /Sem registro/);
  ok("Aprovação só com regra ativa e fonte oficial conferida; CREFITO ainda desativado");

  const onlyPilates = { areas: ["pilates" as const], unclassified: false };
  const legacy = { areas: [], unclassified: true };
  assert.equal(canUseArea(onlyPilates, "pilates"), true);
  assert.equal(canUseArea(onlyPilates, "musculacao"), false);
  assert.equal(canUseArea(onlyPilates, null), false, "conta nova não cria treino sem área");
  assert.equal(canUseArea(legacy, null), true, "conta antiga segue criando sem classificação");
  assert.equal(canUseArea(legacy, "pilates"), false);
  assert.equal(canReadArea(onlyPilates, "musculacao"), false);
  assert.equal(canReadArea(onlyPilates, null), true);
  assert.equal(isAreaProfessional({ areas: [], unclassified: false }), false);
  ok("Pilates não abre Musculação; conta antiga mantém o trabalho sem classificação");

  for (const ex of EXERCISES) {
    assert.ok(muscleGroupsOf(ex.primaryMuscles).length > 0, `${ex.id} tem grupo muscular`);
    if (ex.modality === "pilates") assert.ok(pilatesModalitiesOf(ex.equipment).length > 0, `${ex.id} tem modalidade de Pilates`);
  }
  ok("Biblioteca de Musculação por grupo muscular e de Pilates por modalidade cobrem tudo");

  const repo = new DemoRepository(new MemStorage() as unknown as Storage);
  const profA = actor("prof_a");
  const profB = actor("prof_b");
  const profC = actor("prof_c");
  const admin = actor("admin_1");
  assert.deepEqual(await repo.getAreaAccess(profB), { areas: ["pilates"], unclassified: false });
  const assessmentB = (await repo.listAssessments(profB))[0];
  const draftMus = createDraftFromAssessment({ actor: profB, assessment: assessmentB, suggestion: null, title: "Ficha", frequencyPerWeek: 3, weeks: 4, startDate: "2027-02-01", area: "musculacao" });
  await rejects(repo.savePlan(profB, draftMus), /Musculação aprovada/);
  await rejects(repo.savePlan(profB, { ...draftMus, area: null }), /Escolha a área/);
  await repo.savePlan(profB, { ...draftMus, area: "pilates" });
  assert.equal((await repo.listPlans(profB)).length, 1);
  assert.deepEqual(await repo.listTemplates(profB, "musculacao"), []);
  await rejects(repo.saveTemplate(profB, { area: "musculacao", modality: "", title: "X", description: "", sessions: [] }), /Musculação aprovada/);
  assert.deepEqual(await repo.getAreaAccess(profC), { areas: [], unclassified: false });
  assert.deepEqual(await repo.listAssessments(profC), [], "sem área aprovada, avaliações (e composição corporal) ficam fechadas");
  await rejects(repo.createTrainee(profC, { code: "N-1", displayName: "Teste", goal: "", experience: "iniciante" } as never), /ainda não foi aprovada/);
  ok("Na demonstração, a área não aprovada fica fechada em leitura e gravação");

  await rejects(repo.adminDecideAreaRequest(profA, "ar_c_pil", "aprovado", ""), /administrativo/);
  await rejects(repo.adminDecideAreaRequest(admin, "ar_c_pil", "aprovado", ""), /desativada/);
  await rejects(repo.adminDecideAreaRequest(admin, "ar_c_pil", "recusado", "não"), /motivo/);
  await repo.adminDecideAreaRequest(admin, "ar_c_pil", "recusado", "Fisioterapia ainda não habilitada para Pilates.");
  let mine = await repo.getMyAreas(profC);
  assert.equal(mine.requests[0].status, "recusado");
  assert.equal(mine.requests[0].decisionReason, "Fisioterapia ainda não habilitada para Pilates.");
  await repo.submitAreaRequest(profC, { area: "pilates", profession: "educacao_fisica", council: "CREF", registryNumber: "000003g", registryUf: "mg", note: "Corrigi a profissão" });
  mine = await repo.getMyAreas(profC);
  assert.deepEqual([mine.requests[0].status, mine.requests[0].submissionCount, mine.requests[0].registryNumber, mine.requests[0].registryUf], ["pendente", 2, "000003-G", "MG"]);
  assert.deepEqual(mine.events.map((e) => e.action), ["enviado", "recusado", "reenviado"]);
  const approved = await repo.adminDecideAreaRequest(admin, "ar_c_pil", "aprovado", "");
  assert.deepEqual([approved.status, approved.decidedBy, approved.ruleId, typeof approved.decidedAt], ["aprovado", "admin_1", "pilates-educacao_fisica-CREF", "string"]);
  assert.deepEqual(await repo.getAreaAccess(profC), { areas: ["pilates"], unclassified: false });
  await repo.submitAreaRequest(profC, { area: "pilates", profession: "educacao_fisica", council: "CREF", registryNumber: "000004-G", registryUf: "MG", note: "" });
  let corr = (await repo.getMyAreas(profC)).requests[0];
  assert.deepEqual([corr.status, corr.registryNumber, corr.correction?.registryNumber, typeof corr.correctionSubmittedAt], ["aprovado", "000003-G", "000004-G", "string"], "trocar o registro vira correção em análise");
  assert.deepEqual(await repo.getAreaAccess(profC), { areas: ["pilates"], unclassified: false }, "a área segue aberta durante a análise da correção");
  await rejects(repo.adminDecideAreaCorrection(profA, "ar_c_pil", "aprovado", ""), /administrativo/);
  await rejects(repo.adminDecideAreaCorrection(admin, "ar_c_pil", "recusado", "não"), /motivo/);
  await repo.adminDecideAreaCorrection(admin, "ar_c_pil", "recusado", "Número não confere no conselho.");
  corr = (await repo.getMyAreas(profC)).requests[0];
  assert.deepEqual([corr.status, corr.registryNumber, corr.correction, corr.correctionRefusal], ["aprovado", "000003-G", null, "Número não confere no conselho."]);
  await rejects(repo.adminDecideAreaCorrection(admin, "ar_c_pil", "aprovado", ""), /correção/);
  await repo.submitAreaRequest(profC, { area: "pilates", profession: "educacao_fisica", council: "CREF", registryNumber: "000005-G", registryUf: "MG", note: "" });
  assert.equal((await repo.getMyAreas(profC)).requests[0].correctionRefusal, null, "nova correção limpa a recusa anterior");
  await repo.adminDecideAreaCorrection(admin, "ar_c_pil", "aprovado", "");
  corr = (await repo.getMyAreas(profC)).requests[0];
  assert.deepEqual([corr.status, corr.registryNumber, corr.correction], ["aprovado", "000005-G", null]);
  assert.deepEqual((await repo.getMyAreas(profC)).events.map((e) => e.action).slice(-4), ["correcao_enviada", "correcao_recusada", "correcao_enviada", "correcao_aprovada"]);
  assert.deepEqual(await repo.getAreaAccess(profC), { areas: ["pilates"], unclassified: false });
  await rejects(repo.adminSetAreaRule(admin, { ...DEFAULT_RULES.find((r) => r.id === "pilates-fisioterapia-CREFITO")!, active: true }), /link oficial/);
  ok("Recusa com motivo, reenvio corrigido, aprovação com quem e quando, correção do registro mantém a área aberta");

  const aluno = actor("aluno_142");
  const fichas = (await repo.listPlans(aluno)).filter((p) => practitionerView(p, aluno));
  assert.deepEqual(fichas.map((p) => p.area).sort(), ["musculacao", "pilates"]);
  const pil = fichas.find((p) => p.area === "pilates")!;
  const view = practitionerView(pil, aluno)!;
  assert.deepEqual(view.sessions.map((s) => s.modality), ["solo", "reformer"]);
  assert.ok(view.sessions[0].items.some((i) => i.adaptation), "adaptação chega ao aluno");
  assert.equal(view.sessions[0].items.every((i) => i.privateNote === ""), true);
  ok("O aluno vê as fichas de Pilates e de Musculação, cada uma identificada");

  const old = (await repo.listPlans(profA)).find((p) => p.id === "pl_0157_old")!;
  assert.equal(old.area ?? null, null);
  await repo.savePlan(profA, { ...old, area: "musculacao" });
  assert.equal((await repo.getPlan(profA, "pl_0157_old"))!.area, "musculacao");
  const freshB = new DemoRepository(new MemStorage() as unknown as Storage);
  const oldPlanForB = { ...old, id: "pl_x", ownerId: "prof_b", traineeId: "tr_0203", area: null };
  await rejects(freshB.savePlan(profB, oldPlanForB), /Escolha a área/);
  ok("Treino antigo segue acessível como “sem classificação” e pode ser classificado");

  const plan142 = (await repo.listPlans(profA)).find((p) => p.id === "pl_0142_pil")!;
  const sessions = copySessions(latest(plan142).sessions.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, privateNote: "segredo", reviewCriteria: "x" })) })));
  assert.ok(sessions.every((s) => s.items.every((i) => i.privateNote === "" && i.reviewCriteria === "")));
  assert.equal(sessions[0].modality, "solo");
  const tpl = await repo.saveTemplate(profA, { area: "pilates", modality: "solo", title: "Solo base", description: "", sessions });
  assert.equal((await repo.listTemplates(profA, "pilates")).length, 1);
  const fromTpl = createDraftFromAssessment({ actor: profA, assessment: (await repo.listAssessments(profA))[0], suggestion: null, title: "Nova", frequencyPerWeek: 2, weeks: 4, startDate: "2027-03-01", area: "pilates", fromTemplate: tpl });
  assert.equal(fromTpl.area, "pilates");
  assert.equal(latest(fromTpl).sessions.length, 2);
  assert.notEqual(latest(fromTpl).sessions[0].id, tpl.sessions[0].id, "ids novos");
  ok("Modelos por área nascem de um treino e viram rascunho para outro aluno");

  const mus = (await repo.listPlans(profA)).find((p) => p.id === "pl_0142")!;
  const tracks = loadProgression(mus, await repo.listLogs(profA, "tr_0142"));
  const goblet = tracks.find((t) => t.exerciseId === "goblet-squat")!;
  assert.deepEqual([goblet.prescribedKg, goblet.points.length, goblet.points[0].maxKg, goblet.points.at(-1)!.maxKg, goblet.changeKg], [10, 7, 10, 14, 4]);
  assert.equal(tracks.some((t) => t.exerciseId === "seated-row" && t.points.length === 0), false);
  ok("Progressão de carga por exercício, com a maior carga do dia");

  const pilCref = (await repo.adminListAreaRequests(admin)).rules.find((r) => r.id === "pilates-educacao_fisica-CREF")!;
  const underPil = approvalsUnderRule((await repo.adminListAreaRequests(admin)).items, pilCref.id);
  assert.ok([profA.id, profC.id].every((id) => underPil.some((r) => r.userId === id)));
  assert.ok(underPil.every((r) => r.area === "pilates"));
  await rejects(repo.adminSetAreaRule(admin, { ...pilCref, active: false, note: "" }), /observação/);
  assert.deepEqual((await repo.getAreaAccess(profA)).areas.sort(), ["musculacao", "pilates"], "a recusa não muda nada");
  await repo.adminSetAreaRule(admin, { ...pilCref, active: false, note: "Base legal em revisão." });
  assert.deepEqual((await repo.getAreaAccess(profA)).areas, ["musculacao"], "só a área da regra desativada sai");
  assert.deepEqual(await repo.getAreaAccess(profC), { areas: [], unclassified: false });
  const revoked = (await repo.getMyAreas(profA)).requests.find((r) => r.area === "pilates")!;
  assert.deepEqual([revoked.status, revoked.ruleId, revoked.decisionReason], ["recusado", null, "A regra de Pilates para Educação Física (CREF) foi desativada: Base legal em revisão."]);
  assert.equal((await repo.getMyAreas(profA)).events.at(-1)!.action, "regra_desativada");
  await repo.adminSetAreaRule(admin, { ...pilCref, active: true });
  assert.deepEqual((await repo.getAreaAccess(profA)).areas, ["musculacao"], "reativar não devolve a aprovação sozinho");
  ok("Desativar uma regra revoga as aprovações dadas com ela, com motivo e histórico");

  console.log(`\n${n} testes das áreas profissionais passaram.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
