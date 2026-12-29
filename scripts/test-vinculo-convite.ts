import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SupabaseRepository } from "../src/lib/data/supabase-repository";
import { acceptsFeedback } from "../src/lib/domain/schedule";

const root = process.cwd();
const src = path.join(root, "src");
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = walk(src).filter((f) => /\.(ts|tsx)$/.test(f));
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
let n = 0;
const ok = (m: string) => {
  n++;
  console.log("✓", m);
};

assert.ok(!fs.existsSync(path.join(src, "app", "selecionar-professor")), "rota /selecionar-professor removida");
const removed = /selecionar-professor|request_student_link|decide_student_link|student_link_requests|professionals_directory|StudentLinkRequest|listLinkRequests/;
const leftovers = files.filter((f) => removed.test(fs.readFileSync(f, "utf8"))).map((f) => path.relative(root, f));
assert.deepEqual(leftovers, [], "nenhuma referência ao pedido de vínculo antigo");
ok("Sem pedido de vínculo nem diretório de profissionais: o vínculo vem só do convite");

const ficha = read("src/app/(dados)/app/alunos/[id]/page.tsx");
assert.ok(ficha.includes("<PractitionerAccessPanel") && ficha.includes('can(actor.role, "plan.publish") && trainee.ownerId === actor.id'));
assert.ok(!/outro profissional|fora da sua responsabilidade/.test(ficha), "mensagem de não encontrado não sugere dono");
ok("Ficha do aluno mantém o painel de convite, restrito ao professor dono");

const login = read("src/app/login/page.tsx");
assert.ok(login.includes("destinationFor(p?.role, next)"));
assert.ok(!/pe_student/.test(login), "login não trata o estudante de Educação Física como aluno");
ok("Login usa o papel do convite (practitioner) para levar o aluno à área dele");

const pixFiles = files.filter((f) => /teacher_pix_keys|upsertTeacherPixKey|recordPayment/.test(fs.readFileSync(f, "utf8")));
assert.ok(pixFiles.length > 0);
for (const f of pixFiles) {
  const s = fs.readFileSync(f, "utf8");
  assert.ok(!/startCheckout|callFunction\(\s*"billing"|asaas/i.test(s), `${path.relative(root, f)} não chama a cobrança`);
}
const checkoutCallers = files.filter((f) => /startCheckout\(/.test(fs.readFileSync(f, "utf8")) && !f.endsWith(path.join("subscription", "checkout.ts")));
for (const f of checkoutCallers) {
  assert.ok(fs.readFileSync(f, "utf8").includes("BILLING_ENABLED"), `${path.relative(root, f)} confere BILLING_ENABLED antes do checkout`);
}
ok(`Pix e mensalidades ficam fora da cobrança; checkout só com BILLING_ENABLED (${checkoutCallers.length} telas)`);

const acesso = read("src/app/(dados)/conta/acesso/page.tsx");
const renewing = acesso.slice(acesso.indexOf("function renewing("), acesso.indexOf("}", acesso.indexOf("function renewing(")) + 1);
assert.ok(renewing.includes('sub.billingStatus !== "canceled"'), "renovação viva enquanto não cancelada");
assert.ok(!/billingStatus === "active"|paidThrough/.test(renewing), "não exige pagamento já feito: a agendada precisa poder ser cancelada");
ok("Assinatura agendada para o fim do teste continua cancelável antes da primeira cobrança");

const agenda = read("src/app/(dados)/aluno/agenda/page.tsx");
assert.ok(/convite/.test(agenda) && !/Escolher professor/.test(agenda));
ok("Agenda do aluno sem vínculo explica o convite");

async function feedbackDaAula() {
  const run = async (existing: { id: string } | null) => {
    const calls: { table: string; op: string; row: Record<string, unknown> }[] = [];
    const db = {
      from(table: string) {
        let op = "select";
        const q: Record<string, unknown> = {
          select: () => q, eq: () => q,
          insert: (row: Record<string, unknown>) => { op = "insert"; calls.push({ table, op, row }); return q; },
          update: (row: Record<string, unknown>) => { op = "update"; calls.push({ table, op, row }); return q; },
          maybeSingle: async () => ({ data: existing, error: null }),
          single: async () => ({ data: table === "trainees" ? { owner_id: "professor" } : { id: "fb", ...calls[calls.length - 1].row }, error: null }),
        };
        return q;
      },
    };
    const repo = new SupabaseRepository(db as never);
    await repo.upsertStudentExerciseFeedback({ id: "aluno", name: "Aluno", role: "practitioner", traineeId: "ficha" }, {
      occurrenceId: "aula", planVersionId: "v1", traineeId: "ficha", sessionId: "s1", prescribedId: "px1", exerciseName: "Remada", prescribedDose: {}, prescribedResistance: {}, studentReport: "Foi bem",
    });
    return calls;
  };
  const [novo] = await run(null);
  assert.equal(novo.op, "insert");
  assert.equal(novo.row.owner_id, "professor", "o dono é o professor da ficha, não o aluno");
  const [edicao] = await run({ id: "fb" });
  assert.equal(edicao.op, "update");
  assert.ok(!("owner_id" in edicao.row) && !("prescribed_dose" in edicao.row), "editar não mexe no dono nem no que foi prescrito");
  const now = Date.parse("2026-12-29T12:00:00Z");
  const aula = (status: string, scheduledAt: string) => acceptsFeedback({ status, scheduledAt }, now);
  assert.ok(aula("realizada", "2026-12-28T10:00:00Z") && aula("agendada", "2026-12-28T10:00:00Z"));
  assert.ok(!aula("agendada", "2026-12-30T10:00:00Z") && !aula("cancelada", "2026-12-28T10:00:00Z"));
  assert.ok(read("src/app/(dados)/aluno/agenda/page.tsx").includes("<LessonFeedbackForm"), "o aluno registra na agenda dele");
  assert.ok(!read("src/app/(dados)/app/alunos/[id]/page.tsx").includes("upsertStudentExerciseFeedback"), "na ficha, o professor só lê");
  ok("Feedback da aula: o aluno grava em nome do professor da ficha, e o professor só lê");
}
feedbackDaAula().then(() => {
console.log(`\n${n} testes do vínculo pelo convite passaram.`);
}).catch((e) => { console.error(e); process.exit(1); });
