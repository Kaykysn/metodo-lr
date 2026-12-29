import type { Actor, Assessment, ExecutionLog, Trainee, TrainingPlan, TrainingSession } from "@/lib/domain/types";
import {
  AREA_LABEL,
  DEFAULT_RULES,
  approvalBlocker,
  correctionBlocker,
  approvalsUnderRule,
  ruleChangeProblem,
  ruleOffReason,
  areaRequestProblem,
  canReadArea,
  canUseArea,
  isAreaProfessional,
  normalizeRegistry,
  ruleFor,
  type Area,
  type AreaAccess,
  type AreaEvent,
  type AreaRequest,
  type AreaRequestInput,
  type AreaRule,
} from "@/lib/domain/professional-areas";
import { can, PermissionError } from "@/lib/domain/roles";
import { buildSeed, DEMO_ACTORS, emptyBlocks } from "./seed";
import { newId } from "@/lib/domain/plans";
import { checkActivation, traineeUsage } from "@/lib/subscription/limits";
import { isValidTime, type FollowUpData, type FollowUpNote, type SessionChange, type WeeklySlot } from "@/lib/domain/schedule";

export interface SaveReceipt {
  savedAt: string;
  target: "demo-browser" | "supabase";
}

export interface Repository {
  readonly mode: "demo" | "supabase";
  listTrainees(actor: Actor): Promise<Trainee[]>;
  getTrainee(actor: Actor, id: string): Promise<Trainee | null>;
  createTrainee(actor: Actor, input: Pick<Trainee, "displayName" | "goal" | "experience" | "birthYear">): Promise<Trainee>;
  setTraineeArchived(actor: Actor, id: string, archived: boolean): Promise<Trainee>;
  listAssessments(actor: Actor, traineeId?: string): Promise<Assessment[]>;
  getAssessment(actor: Actor, id: string): Promise<Assessment | null>;
  createAssessment(actor: Actor, traineeId: string): Promise<Assessment>;
  saveAssessment(actor: Actor, a: Assessment): Promise<SaveReceipt>;
  listPlans(actor: Actor, traineeId?: string): Promise<TrainingPlan[]>;
  getPlan(actor: Actor, id: string): Promise<TrainingPlan | null>;
  savePlan(actor: Actor, plan: TrainingPlan): Promise<SaveReceipt>;
  listLogs(actor: Actor, traineeId: string): Promise<ExecutionLog[]>;
  addLogs(actor: Actor, logs: ExecutionLog[]): Promise<SaveReceipt>;
  getFollowUp(actor: Actor, traineeId: string): Promise<FollowUpData>;
  saveWeeklySlots(actor: Actor, traineeId: string, slots: SlotInput[]): Promise<SaveReceipt>;
  addSessionChange(actor: Actor, change: SessionChangeInput): Promise<SaveReceipt>;
  removeSessionChange(actor: Actor, traineeId: string, changeId: string): Promise<SaveReceipt>;
  saveFollowUpNote(actor: Actor, note: NoteInput): Promise<SaveReceipt>;

  listMyTeachers(actor: Actor): Promise<{ id: string; teacherUserId: string; traineeId: string; fullName: string; institution: string | null }[]>;

  listTeacherPlans(actor: Actor): Promise<TeacherPlan[]>;
  createTeacherPlan(actor: Actor, input: TeacherPlanInput): Promise<TeacherPlan>;
  updateTeacherPlan(actor: Actor, id: string, input: Partial<TeacherPlanInput>): Promise<TeacherPlan>;
  archiveTeacherPlan(actor: Actor, id: string): Promise<TeacherPlan>;

  getTeacherPixKey(actor: Actor): Promise<TeacherPixKey | null>;
  upsertTeacherPixKey(actor: Actor, input: TeacherPixKeyInput): Promise<TeacherPixKey>;

  listMyTeacherPix(actor: Actor): Promise<{ traineeId: string; pixKey: string; pixKeyType: string; holderName: string }[]>;

  setTraineePlan(actor: Actor, traineeId: string, input: { teacherPlanId: string | null; paymentDueDay: number | null }): Promise<Trainee>;
  undoPayment(actor: Actor, paymentId: string): Promise<void>;
  listStudentMonthlyPayments(actor: Actor, traineeId?: string): Promise<StudentMonthlyPayment[]>;
  generateMonthlyPayments(actor: Actor, competence: string): Promise<number>;
  recordPayment(actor: Actor, paymentId: string, paidValueCents: number, method: string, note?: string): Promise<StudentMonthlyPayment>;

  listTeacherAvailability(actor: Actor): Promise<TeacherAvailability[]>;
  createTeacherAvailability(actor: Actor, input: TeacherAvailabilityInput): Promise<TeacherAvailability>;
  updateTeacherAvailability(actor: Actor, id: string, input: Partial<TeacherAvailabilityInput>): Promise<TeacherAvailability>;
  deleteTeacherAvailability(actor: Actor, id: string): Promise<void>;

  listStudentSchedules(actor: Actor, traineeId?: string): Promise<StudentSchedule[]>;
  createStudentSchedule(actor: Actor, input: StudentScheduleInput): Promise<StudentSchedule>;
  chooseStudentSchedule(actor: Actor, input: { traineeId: string; availabilityId: string; gymName?: string; scheduleId?: string }): Promise<StudentSchedule>;
  updateStudentSchedule(actor: Actor, id: string, input: Partial<StudentScheduleInput>): Promise<StudentSchedule>;
  deleteStudentSchedule(actor: Actor, id: string): Promise<void>;

  listScheduleOccurrences(actor: Actor, traineeId?: string, weekStart?: string): Promise<ScheduleOccurrence[]>;
  cancelOccurrence(actor: Actor, occurrenceId: string, reason?: string): Promise<CancelOccurrenceResult>;
  rescheduleOccurrence(actor: Actor, occurrenceId: string, newAvailabilityId: string, newGymName?: string, isReplacement?: boolean): Promise<{ status: string; newOccurrenceId: string; message: string }>;
  generateWeeklyOccurrences(actor: Actor, weekStart: string): Promise<number>;
  initWeeklyReplacementBalance(actor: Actor, traineeId: string, weekStart: string): Promise<WeeklyReplacementBalance>;

  listStudentExerciseFeedback(actor: Actor, occurrenceId: string): Promise<StudentExerciseFeedback[]>;
  upsertStudentExerciseFeedback(actor: Actor, input: StudentExerciseFeedbackInput): Promise<StudentExerciseFeedback>;

  listTeacherNotifications(actor: Actor, unreadOnly?: boolean): Promise<TeacherNotification[]>;
  markNotificationRead(actor: Actor, notificationId: string): Promise<void>;

  getAreaAccess(actor: Actor): Promise<AreaAccess>;
  getMyAreas(actor: Actor): Promise<AreaOverview>;
  submitAreaRequest(actor: Actor, input: AreaRequestInput): Promise<AreaRequest>;
  adminListAreaRequests(actor: Actor): Promise<AdminAreaOverview>;
  adminDecideAreaRequest(actor: Actor, id: string, decision: "aprovado" | "recusado", reason: string): Promise<AreaRequest>;
  adminDecideAreaCorrection(actor: Actor, id: string, decision: "aprovado" | "recusado", reason: string): Promise<AreaRequest>;
  adminSetAreaRule(actor: Actor, rule: AreaRule): Promise<AreaRule>;
  listTemplates(actor: Actor, area: Area): Promise<AreaTemplate[]>;
  saveTemplate(actor: Actor, input: AreaTemplateInput): Promise<AreaTemplate>;
  deleteTemplate(actor: Actor, id: string): Promise<void>;
}

export interface AreaOverview {
  requests: AreaRequest[];
  events: AreaEvent[];
  rules: AreaRule[];
}

export interface AdminAreaRequest extends AreaRequest {
  fullName: string;
  email: string;
}

export interface AdminAreaOverview {
  items: AdminAreaRequest[];
  events: AreaEvent[];
  rules: AreaRule[];
}

export interface AreaTemplate {
  id: string;
  ownerId: string;
  area: Area;
  modality: string;
  title: string;
  description: string;
  sessions: TrainingSession[];
  createdAt: string;
  updatedAt: string;
}

export type AreaTemplateInput = Pick<AreaTemplate, "area" | "modality" | "title" | "description" | "sessions"> & { id?: string };

export function templateProblem(t: AreaTemplateInput): string | null {
  if (!t.title.trim()) return "Dê um nome ao modelo.";
  if (t.title.length > 120) return "Nome longo demais (até 120 caracteres).";
  if (t.modality.length > 40) return "Modalidade longa demais.";
  if (t.description.length > 2000) return "Descrição longa demais (até 2.000 caracteres).";
  return null;
}

export type SlotInput = Pick<WeeklySlot, "weekday" | "startTime" | "durationMin">;
export type SessionChangeInput = Pick<SessionChange, "traineeId" | "kind" | "originalAt" | "scheduledAt" | "durationMin" | "note">;
export type NoteInput = Pick<FollowUpNote, "traineeId" | "occurredOn" | "sessionAt" | "studentReport" | "professionalNote"> & { id?: string };

export interface TeacherPlan {
  id: string;
  ownerId: string;
  name: string;
  monthlyValueCents: number;
  weeklyFrequency: number;
  isActive: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherPlanInput {
  name: string;
  monthlyValueCents: number;
  weeklyFrequency: number;
  isActive?: boolean;
}

export interface TeacherPixKey {
  ownerId: string;
  pixKey: string;
  pixKeyType: "cpf" | "cnpj" | "email" | "phone" | "evp" | "aleatoria";
  holderName: string;
  holderDocument: string | null;
  updatedAt: string;
  updatedBy: string;
}

export interface TeacherPixKeyInput {
  pixKey: string;
  pixKeyType: "cpf" | "cnpj" | "email" | "phone" | "evp" | "aleatoria";
  holderName: string;
  holderDocument?: string;
}

export interface StudentMonthlyPayment {
  id: string;
  traineeId: string;
  ownerId: string;
  teacherPlanId: string;
  competence: string;
  dueDate: string;
  valueCents: number;
  status: "pendente" | "pago" | "parcial" | "isento" | "cancelado";
  paidAt: string | null;
  paidValueCents: number | null;
  paymentMethod: string | null;
  notedBy: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TeacherAvailability {
  id: string;
  ownerId: string;
  weekday: number;
  startTime: string;
  durationMin: number;
  capacity: number;
  gymName: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface TeacherAvailabilityInput {
  weekday: number;
  startTime: string;
  durationMin: number;
  capacity?: number;
  gymName?: string;
  isActive?: boolean;
}

export interface CancelOccurrenceResult {
  status: string;
  message: string;
  weekStart: string;
  minutesBefore: number;
  balance: number;
}

export interface StudentSchedule {
  id: string;
  traineeId: string;
  ownerId: string;
  teacherPlanId: string;
  teacherAvailabilityId: string;
  weekday: number;
  startTime: string;
  durationMin: number;
  gymName: string | null;
  status: "ativo" | "pausado" | "cancelado";
  weekStart: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentScheduleInput {
  traineeId: string;
  teacherPlanId: string;
  teacherAvailabilityId: string;
  weekday: number;
  startTime: string;
  durationMin: number;
  gymName?: string;
  status?: "ativo" | "pausado" | "cancelado";
  weekStart: string;
}

export interface ScheduleOccurrence {
  id: string;
  studentScheduleId: string;
  traineeId: string;
  ownerId: string;
  weekStart: string;
  scheduledAt: string;
  durationMin: number;
  gymName: string | null;
  status: "agendada" | "realizada" | "cancelada" | "remarcada" | "perdida" | "reposicao";
  originalScheduledAt: string | null;
  rescheduledFrom?: string | null;
  changeReason: string | null;
  changedBy: string | null;
  changedAt: string | null;
  createdAt: string;
}

export interface WeeklyReplacementBalance {
  id: string;
  traineeId: string;
  ownerId: string;
  weekStart: string;
  balance: number;
  updatedAt: string;
}

export interface StudentExerciseFeedback {
  id: string;
  occurrenceId: string;
  planVersionId: string;
  traineeId: string;
  ownerId: string;
  sessionId: string;
  prescribedId: string;
  exerciseName: string;
  prescribedDose: any;
  prescribedResistance: any;
  prescribedEffort: any | null;
  performedDose: any | null;
  performedResistance: any | null;
  performedEffort: any | null;
  discomfortLevel: number | null;
  discomfortNote: string | null;
  studentReport: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentExerciseFeedbackInput {
  occurrenceId: string;
  planVersionId: string;
  traineeId: string;
  sessionId: string;
  prescribedId: string;
  exerciseName: string;
  prescribedDose: any;
  prescribedResistance: any;
  prescribedEffort?: any;
  performedDose?: any;
  performedResistance?: any;
  performedEffort?: any;
  discomfortLevel?: number;
  discomfortNote?: string;
  studentReport?: string;
}

export interface TeacherNotification {
  id: string;
  ownerId: string;
  traineeId: string | null;
  studentUserId: string | null;
  type: "link_request" | "schedule_choice" | "gym_change" | "reschedule" | "cancellation" | "late_cancellation" | "feedback_edit" | "payment_recorded";
  title: string;
  summary: string;
  referenceId: string | null;
  referenceType: "trainee" | "occurrence" | "payment" | "link_request" | "feedback" | null;
  readAt: string | null;
  createdAt: string;
}

export function followUpProblem(x: { slots?: SlotInput[]; change?: SessionChangeInput; note?: NoteInput }): string | null {
  if (x.slots) {
    const seen = new Set<string>();
    for (const s of x.slots) {
      if (!Number.isInteger(s.weekday) || s.weekday < 0 || s.weekday > 6) return "Dia da semana inválido.";
      if (!isValidTime(s.startTime)) return "Informe a hora no formato 00:00.";
      if (!Number.isInteger(s.durationMin) || s.durationMin < 10 || s.durationMin > 300) return "A duração vai de 10 a 300 minutos.";
      const k = `${s.weekday}-${s.startTime}`;
      if (seen.has(k)) return "Há dois horários iguais no mesmo dia.";
      seen.add(k);
    }
  }
  if (x.change) {
    const c = x.change;
    if (c.kind === "avulso" && (!c.scheduledAt || c.originalAt)) return "Informe a data e a hora do atendimento.";
    if (c.kind === "remarcacao" && (!c.scheduledAt || !c.originalAt)) return "Informe o novo horário.";
    if (c.kind === "cancelamento" && (!c.originalAt || c.scheduledAt)) return "Atendimento inválido.";
    if (c.scheduledAt && !Number.isFinite(Date.parse(c.scheduledAt))) return "Data ou hora inválida.";
    if (c.durationMin < 10 || c.durationMin > 300) return "A duração vai de 10 a 300 minutos.";
    if (c.note.length > 500) return "Observação longa demais (até 500 caracteres).";
  }
  if (x.note) {
    const n = x.note;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.occurredOn)) return "Informe a data.";
    if (!n.studentReport.trim() && !n.professionalNote.trim()) return "Escreva o relato do aluno ou a sua observação.";
    if (n.studentReport.length > 4000 || n.professionalNote.length > 4000) return "Texto longo demais (até 4.000 caracteres por campo).";
  }
  return null;
}

export function canAccessTrainee(actor: Actor, t: Pick<Trainee, "id" | "ownerId">): boolean {
  switch (actor.role) {
    case "teacher":
    case "physiotherapist":
      return t.ownerId === actor.id;
    case "pe_student":
      return t.ownerId === actor.id;
    case "practitioner":
      return actor.traineeId === t.id;
    default:
      return false;
  }
}

function deny(action: Parameters<typeof can>[1], msg: string): never {
  throw new PermissionError(action, msg);
}

export const ARCHIVED_MESSAGE = "Este aluno está arquivado. Reative para registrar avaliações, treinos ou execuções. O histórico continua disponível para consulta.";

export interface CommercialGuard {
  canCreate(): string | null;
  activeLimit(): number | null;
}

const KEY = "lr_demo_v2";
type DemoState = ReturnType<typeof buildSeed> & {
  schedule?: WeeklySlot[];
  sessionChanges?: SessionChange[];
  followups?: FollowUpNote[];
  areaRequests?: AreaRequest[];
  areaEvents?: AreaEvent[];
  areaRules?: AreaRule[];
  templates?: AreaTemplate[];
};

const DEMO_LEGACY = new Set(["prof_a"]);

function demoAreaSeed(): Pick<DemoState, "areaRequests" | "areaEvents" | "areaRules" | "templates"> {
  const at = "2027-01-10T12:00:00.000Z";
  const base = { note: "", submissionCount: 1, submittedAt: at, decidedAt: at, decidedBy: "admin_1", correction: null, correctionSubmittedAt: null, correctionRefusal: null };
  const req = (id: string, userId: string, area: Area, status: AreaRequest["status"], extra: Partial<AreaRequest> = {}): AreaRequest => ({
    ...base,
    id,
    userId,
    area,
    status,
    profession: "educacao_fisica",
    council: "CREF",
    registryNumber: "000000-G",
    registryUf: "RJ",
    decisionReason: null,
    ruleId: status === "aprovado" ? `${area}-educacao_fisica-CREF` : null,
    ...extra,
  });
  const requests = [
    req("ar_a_pil", "prof_a", "pilates", "aprovado"),
    req("ar_a_mus", "prof_a", "musculacao", "aprovado"),
    req("ar_b_pil", "prof_b", "pilates", "aprovado", { registryNumber: "000001-G", registryUf: "SP" }),
    req("ar_b_mus", "prof_b", "musculacao", "recusado", { registryNumber: "000001-G", registryUf: "SP", decisionReason: "O número do registro não confere com o nome no conselho. Confira e envie de novo." }),
    req("ar_c_pil", "prof_c", "pilates", "pendente", { registryNumber: "000002-G", registryUf: "MG", decidedAt: null, decidedBy: null, profession: "fisioterapia", council: "CREFITO" }),
  ];
  const events: AreaEvent[] = requests.flatMap((r) => {
    const sent: AreaEvent = { id: `ev_${r.id}_1`, requestId: r.id, area: r.area, action: "enviado", actorId: r.userId, reason: null, createdAt: "2027-01-08T12:00:00.000Z" };
    return r.status === "pendente" ? [sent] : [sent, { id: `ev_${r.id}_2`, requestId: r.id, area: r.area, action: r.status, actorId: "admin_1", reason: r.decisionReason, createdAt: at }];
  });
  return { areaRequests: requests, areaEvents: events, areaRules: DEFAULT_RULES.map((r) => ({ ...r })), templates: [] };
}

function storageAvailable(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    const k = "__lr_probe";
    window.localStorage.setItem(k, "1");
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}

export class DemoRepository implements Repository {
  readonly mode = "demo" as const;
  private memory: DemoState | null = null;
  guard: CommercialGuard | null = null;

  private assertCanCreate(action: Parameters<typeof can>[1]) {
    const why = this.guard?.canCreate();
    if (why) deny(action, why);
  }
  private assertActivation(s: DemoState, ownerId: string) {
    const limit = this.guard?.activeLimit() ?? null;
    const check = checkActivation(traineeUsage(s.trainees.filter((t) => t.ownerId === ownerId), limit));
    if (!check.ok) deny("trainee.write", check.message);
  }
  private assertNotArchived(t: Trainee, action: Parameters<typeof can>[1]) {
    if (t.archivedAt) deny(action, ARCHIVED_MESSAGE);
  }

  constructor(private storage: Storage | null = storageAvailable()) {}

  get volatile() {
    return this.storage === null;
  }

  private load(): DemoState {
    if (this.storage) {
      const raw = this.storage.getItem(KEY);
      if (raw) {
        try {
          const state = JSON.parse(raw) as DemoState;
          if (!state.areaRequests) Object.assign(state, demoAreaSeed());
          return state;
        } catch {
        }
      }
      const seed: DemoState = { ...buildSeed(), ...demoAreaSeed() };
      this.storage.setItem(KEY, JSON.stringify(seed));
      return seed;
    }
    this.memory = this.memory ?? { ...buildSeed(), ...demoAreaSeed() };
    return this.memory;
  }

  private access(s: DemoState, actor: Actor): AreaAccess {
    const areas = (s.areaRequests ?? []).filter((r) => r.userId === actor.id && r.status === "aprovado").map((r) => r.area);
    return { areas: Array.from(new Set(areas)), unclassified: DEMO_LEGACY.has(actor.id) || actor.role === "pe_student" };
  }
  private assertProfessional(s: DemoState, actor: Actor, action: Parameters<typeof can>[1]) {
    if (!isAreaProfessional(this.access(s, actor))) deny(action, "Sua área profissional ainda não foi aprovada. Acompanhe o pedido em Áreas profissionais.");
  }

  private commit(state: DemoState): SaveReceipt {
    if (this.storage) {
      const text = JSON.stringify(state);
      this.storage.setItem(KEY, text);
      if (this.storage.getItem(KEY) !== text) throw new Error("Não foi possível confirmar a gravação neste navegador.");
    } else {
      this.memory = state;
    }
    return { savedAt: new Date().toISOString(), target: "demo-browser" };
  }

  reset() {
    this.storage?.removeItem(KEY);
    this.memory = null;
  }

  async listTrainees(actor: Actor) {
    return this.load().trainees.filter((t) => canAccessTrainee(actor, t) && actor.role !== "practitioner");
  }
  async getTrainee(actor: Actor, id: string) {
    const t = this.load().trainees.find((x) => x.id === id) ?? null;
    return t && canAccessTrainee(actor, t) ? t : null;
  }
  async createTrainee(actor: Actor, input: Pick<Trainee, "displayName" | "goal" | "experience" | "birthYear">) {
    if (!can(actor.role, "trainee.write")) deny("trainee.write", "Seu perfil não pode cadastrar alunos.");
    this.assertCanCreate("trainee.write");
    const s = this.load();
    this.assertProfessional(s, actor, "trainee.write");
    this.assertActivation(s, actor.id);
    const n = s.trainees.length + 1;
    const t: Trainee = {
      id: newId("tr"),
      ownerId: actor.id,
      code: actor.role === "pe_student" ? `CASO-${String(n).padStart(2, "0")}` : `AL-${String(1000 + n).slice(-4)}`,
      createdAt: new Date().toISOString(),
      isDemo: true,
      ...input,
    };
    s.trainees.push(t);
    this.commit(s);
    return t;
  }
  async setTraineeArchived(actor: Actor, id: string, archived: boolean) {
    if (!can(actor.role, "trainee.write")) deny("trainee.write", "Seu perfil não pode alterar alunos.");
    const s = this.load();
    const t = s.trainees.find((x) => x.id === id);
    if (!t || !canAccessTrainee(actor, t)) deny("trainee.write", "Aluno não encontrado ou fora da sua responsabilidade.");
    if (!archived && t.archivedAt) {
      this.assertCanCreate("trainee.write");
      this.assertActivation(s, t.ownerId);
    }
    t.archivedAt = archived ? t.archivedAt ?? new Date().toISOString() : null;
    this.commit(s);
    return t;
  }

  async listAssessments(actor: Actor, traineeId?: string) {
    if (!can(actor.role, "assessment.read")) return [];
    const s = this.load();
    if (!isAreaProfessional(this.access(s, actor))) return [];
    const allowed = new Set(s.trainees.filter((t) => canAccessTrainee(actor, t)).map((t) => t.id));
    return s.assessments.filter((a) => allowed.has(a.traineeId) && (!traineeId || a.traineeId === traineeId));
  }
  async getAssessment(actor: Actor, id: string) {
    const list = await this.listAssessments(actor);
    return list.find((a) => a.id === id) ?? null;
  }
  async createAssessment(actor: Actor, traineeId: string) {
    if (!can(actor.role, "assessment.write")) deny("assessment.write", "Seu perfil não pode criar avaliações.");
    this.assertCanCreate("assessment.write");
    const t = await this.getTrainee(actor, traineeId);
    if (!t) deny("assessment.write", "Aluno não encontrado ou fora da sua responsabilidade.");
    this.assertNotArchived(t, "assessment.write");
    const s = this.load();
    this.assertProfessional(s, actor, "assessment.write");
    const prev = s.assessments.filter((a) => a.traineeId === traineeId);
    const a: Assessment = {
      id: newId("av"),
      traineeId,
      ownerId: t.ownerId,
      version: prev.length + 1,
      status: "draft",
      date: new Date().toISOString().slice(0, 10),
      blocks: { ...emptyBlocks(), essentials: { ...emptyBlocks().essentials, goal: t.goal, experience: t.experience } },
      updatedAt: new Date().toISOString(),
      isDemo: true,
    };
    s.assessments.push(a);
    this.commit(s);
    return a;
  }
  async saveAssessment(actor: Actor, a: Assessment) {
    if (!can(actor.role, "assessment.write")) deny("assessment.write", "Seu perfil não pode editar avaliações.");
    const s = this.load();
    this.assertProfessional(s, actor, "assessment.write");
    const t = s.trainees.find((x) => x.id === a.traineeId);
    if (!t || !canAccessTrainee(actor, t)) deny("assessment.write", "Avaliação fora da sua responsabilidade.");
    this.assertNotArchived(t, "assessment.write");
    const i = s.assessments.findIndex((x) => x.id === a.id);
    if (i < 0) deny("assessment.write", "Avaliação inexistente.");
    s.assessments[i] = { ...a, ownerId: s.assessments[i].ownerId, traineeId: s.assessments[i].traineeId, updatedAt: new Date().toISOString() };
    return this.commit(s);
  }

  async listPlans(actor: Actor, traineeId?: string) {
    const s = this.load();
    const access = this.access(s, actor);
    return s.plans.filter((p) => {
      const t = s.trainees.find((x) => x.id === p.traineeId);
      if (!t || !canAccessTrainee(actor, t)) return false;
      if (actor.role === "practitioner" && !p.versions.some((v) => v.status === "published")) return false;
      if (actor.role !== "practitioner" && !canReadArea(access, p.area)) return false;
      return !traineeId || p.traineeId === traineeId;
    });
  }
  async getPlan(actor: Actor, id: string) {
    return (await this.listPlans(actor)).find((p) => p.id === id) ?? null;
  }
  async savePlan(actor: Actor, plan: TrainingPlan) {
    if (!can(actor.role, "plan.draft")) deny("plan.draft", "Seu perfil não pode salvar treinos.");
    const s = this.load();
    const t = s.trainees.find((x) => x.id === plan.traineeId);
    if (!t || !canAccessTrainee(actor, t)) deny("plan.draft", "Aluno fora da sua responsabilidade.");
    this.assertNotArchived(t, "plan.draft");
    const i = s.plans.findIndex((p) => p.id === plan.id);
    const prev = i >= 0 ? s.plans[i] : null;
    const access = this.access(s, actor);
    if (prev && !canUseArea(access, prev.area ?? null)) deny("plan.draft", prev.area ? `Sua conta não tem a área ${AREA_LABEL[prev.area]} aprovada.` : "Treino sem área: classifique em uma área aprovada.");
    if (!canUseArea(access, plan.area ?? null)) {
      deny("plan.draft", plan.area ? `Sua conta não tem a área ${AREA_LABEL[plan.area]} aprovada.` : "Escolha a área do treino (Pilates ou Musculação).");
    }
    const statusChanged = !!prev && plan.versions.some((v) => prev.versions.find((o) => o.id === v.id)?.status !== v.status);
    if (!prev || plan.versions.length > prev.versions.length || statusChanged) this.assertCanCreate("plan.draft");
    if (prev) {
      for (const pv of prev.versions) {
        const nv = plan.versions.find((v) => v.id === pv.id);
        if (!nv) deny("plan.draft", "Não é permitido apagar versões do histórico.");
        if (pv.status !== "draft" && JSON.stringify(pv.sessions) !== JSON.stringify(nv.sessions)) deny("plan.draft", "Versões aprovadas não podem ser editadas. Crie uma nova versão.");
      }
      const approvedNow = plan.versions.some((v) => {
        const old = prev.versions.find((o) => o.id === v.id);
        return v.status !== "draft" && (!old || old.status === "draft") && v.status !== "superseded";
      });
      if (approvedNow && !can(actor.role, "plan.approve")) deny("plan.approve", "Apenas o professor responsável aprova e publica treinos.");
    } else if (plan.versions.some((v) => v.status !== "draft") && !can(actor.role, "plan.approve")) {
      deny("plan.approve", "Apenas o professor responsável aprova e publica treinos.");
    }
    const stored = { ...plan, ownerId: prev?.ownerId ?? t.ownerId };
    if (i >= 0) s.plans[i] = stored;
    else s.plans.push(stored);
    return this.commit(s);
  }

  async listLogs(actor: Actor, traineeId: string) {
    const s = this.load();
    const t = s.trainees.find((x) => x.id === traineeId);
    if (!t || !canAccessTrainee(actor, t)) return [];
    return s.logs.filter((l) => l.traineeId === traineeId);
  }
  async addLogs(actor: Actor, logs: ExecutionLog[]) {
    const why = this.guard?.canCreate();
    if (why) deny("execution.log", "O acesso do seu professor está em modo de consulta. Você continua vendo o último treino liberado.");
    const s = this.load();
    for (const l of logs) {
      const t = s.trainees.find((x) => x.id === l.traineeId);
      if (!t || !canAccessTrainee(actor, t)) deny("execution.log", "Registro fora da sua responsabilidade.");
      this.assertNotArchived(t, "execution.log");
      const plan = s.plans.find((p) => p.versions.some((v) => v.id === l.planVersionId));
      const v = plan?.versions.find((x) => x.id === l.planVersionId);
      if (!v || v.status !== "published") deny("execution.log", "Só dá para anotar a execução de um treino liberado.");
    }
    s.logs.push(...logs);
    return this.commit(s);
  }

  private followUpTrainee(s: DemoState, actor: Actor, traineeId: string, write: boolean) {
    const t = s.trainees.find((x) => x.id === traineeId);
    if (!t || !canAccessTrainee(actor, t) || !can(actor.role, write ? "trainee.write" : "trainee.read")) deny("trainee.read", "Aluno fora da sua responsabilidade.");
    if (write) {
      this.assertNotArchived(t, "trainee.write");
      this.assertCanCreate("trainee.write");
    }
    return t;
  }
  async getFollowUp(actor: Actor, traineeId: string): Promise<FollowUpData> {
    const s = this.load();
    const t = s.trainees.find((x) => x.id === traineeId);
    if (!t || !canAccessTrainee(actor, t) || !can(actor.role, "trainee.read")) return { slots: [], changes: [], notes: [] };
    return {
      slots: (s.schedule ?? []).filter((x) => x.traineeId === traineeId),
      changes: (s.sessionChanges ?? []).filter((x) => x.traineeId === traineeId),
      notes: (s.followups ?? []).filter((x) => x.traineeId === traineeId),
    };
  }
  async saveWeeklySlots(actor: Actor, traineeId: string, slots: SlotInput[]) {
    const s = this.load();
    this.followUpTrainee(s, actor, traineeId, true);
    const why = followUpProblem({ slots });
    if (why) throw new Error(why);
    const keep = (s.schedule ?? []).filter((x) => x.traineeId !== traineeId);
    s.schedule = [...keep, ...slots.map((x) => ({ ...x, id: newId("hr"), traineeId }))];
    return this.commit(s);
  }
  async addSessionChange(actor: Actor, change: SessionChangeInput) {
    const s = this.load();
    this.followUpTrainee(s, actor, change.traineeId, true);
    const why = followUpProblem({ change });
    if (why) throw new Error(why);
    const list = s.sessionChanges ?? [];
    if (change.originalAt && list.some((x) => x.traineeId === change.traineeId && x.originalAt && Date.parse(x.originalAt) === Date.parse(change.originalAt!))) {
      throw new Error("Este atendimento já foi remarcado ou cancelado. Desfaça a alteração anterior primeiro.");
    }
    s.sessionChanges = [...list, { ...change, id: newId("at"), createdAt: new Date().toISOString() }];
    return this.commit(s);
  }
  async removeSessionChange(actor: Actor, traineeId: string, changeId: string) {
    const s = this.load();
    this.followUpTrainee(s, actor, traineeId, true);
    s.sessionChanges = (s.sessionChanges ?? []).filter((x) => !(x.id === changeId && x.traineeId === traineeId));
    return this.commit(s);
  }
  async saveFollowUpNote(actor: Actor, note: NoteInput) {
    const s = this.load();
    this.followUpTrainee(s, actor, note.traineeId, true);
    const why = followUpProblem({ note });
    if (why) throw new Error(why);
    const list = s.followups ?? [];
    const now = new Date().toISOString();
    const existing = note.id ? list.find((x) => x.id === note.id && x.traineeId === note.traineeId) : undefined;
    if (existing) {
      Object.assign(existing, { occurredOn: note.occurredOn, sessionAt: note.sessionAt, studentReport: note.studentReport, professionalNote: note.professionalNote, updatedAt: now });
    } else {
      list.push({ id: newId("fb"), traineeId: note.traineeId, occurredOn: note.occurredOn, sessionAt: note.sessionAt, studentReport: note.studentReport, professionalNote: note.professionalNote, authorId: actor.id, authorName: actor.name, createdAt: now, updatedAt: now });
    }
    s.followups = list;
    return this.commit(s);
  }

  async listTeacherPlans(_actor: Actor): Promise<TeacherPlan[]> {
    return [];
  }
  async createTeacherPlan(_actor: Actor, _input: TeacherPlanInput): Promise<TeacherPlan> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async updateTeacherPlan(_actor: Actor, _id: string, _input: Partial<TeacherPlanInput>): Promise<TeacherPlan> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async archiveTeacherPlan(_actor: Actor, _id: string): Promise<TeacherPlan> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async getTeacherPixKey(_actor: Actor): Promise<TeacherPixKey | null> {
    return null;
  }
  async upsertTeacherPixKey(_actor: Actor, _input: TeacherPixKeyInput): Promise<TeacherPixKey> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async listMyTeacherPix(_actor: Actor): Promise<{ traineeId: string; pixKey: string; pixKeyType: string; holderName: string }[]> {
    return [];
  }

  async setTraineePlan(_actor: Actor, _traineeId: string, _input: { teacherPlanId: string | null; paymentDueDay: number | null }): Promise<Trainee> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async undoPayment(_actor: Actor, _paymentId: string): Promise<void> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async listStudentMonthlyPayments(_actor: Actor, _traineeId?: string): Promise<StudentMonthlyPayment[]> {
    return [];
  }
  async generateMonthlyPayments(_actor: Actor, _competence: string): Promise<number> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async recordPayment(_actor: Actor, _paymentId: string, _paidValueCents: number, _method: string, _note?: string): Promise<StudentMonthlyPayment> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async listTeacherAvailability(_actor: Actor): Promise<TeacherAvailability[]> {
    return [];
  }
  async createTeacherAvailability(_actor: Actor, _input: TeacherAvailabilityInput): Promise<TeacherAvailability> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async updateTeacherAvailability(_actor: Actor, _id: string, _input: Partial<TeacherAvailabilityInput>): Promise<TeacherAvailability> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async deleteTeacherAvailability(_actor: Actor, _id: string): Promise<void> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async listStudentSchedules(_actor: Actor, _traineeId?: string): Promise<StudentSchedule[]> {
    return [];
  }
  async createStudentSchedule(_actor: Actor, _input: StudentScheduleInput): Promise<StudentSchedule> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async updateStudentSchedule(_actor: Actor, _id: string, _input: Partial<StudentScheduleInput>): Promise<StudentSchedule> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async deleteStudentSchedule(_actor: Actor, _id: string): Promise<void> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async listScheduleOccurrences(_actor: Actor, _traineeId?: string, _weekStart?: string): Promise<ScheduleOccurrence[]> {
    return [];
  }
  async chooseStudentSchedule(_actor: Actor, _input: { traineeId: string; availabilityId: string; gymName?: string; scheduleId?: string }): Promise<StudentSchedule> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async cancelOccurrence(_actor: Actor, _occurrenceId: string, _reason?: string): Promise<CancelOccurrenceResult> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async rescheduleOccurrence(_actor: Actor, _occurrenceId: string, _newAvailabilityId: string, _newGymName?: string, _isReplacement?: boolean): Promise<{ status: string; newOccurrenceId: string; message: string }> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async generateWeeklyOccurrences(_actor: Actor, _weekStart: string): Promise<number> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }
  async initWeeklyReplacementBalance(_actor: Actor, _traineeId: string, _weekStart: string): Promise<WeeklyReplacementBalance> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async listStudentExerciseFeedback(_actor: Actor, _occurrenceId: string): Promise<StudentExerciseFeedback[]> {
    return [];
  }
  async upsertStudentExerciseFeedback(_actor: Actor, _input: StudentExerciseFeedbackInput): Promise<StudentExerciseFeedback> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async listTeacherNotifications(_actor: Actor, _unreadOnly?: boolean): Promise<TeacherNotification[]> {
    return [];
  }
  async markNotificationRead(_actor: Actor, _notificationId: string): Promise<void> {
    throw new Error("Não disponível na demonstração. Configure o Supabase.");
  }

  async listMyTeachers(_actor: Actor): Promise<{ id: string; teacherUserId: string; traineeId: string; fullName: string; institution: string | null }[]> {
    return [];
  }

  async getAreaAccess(actor: Actor): Promise<AreaAccess> {
    return this.access(this.load(), actor);
  }
  async getMyAreas(actor: Actor): Promise<AreaOverview> {
    const s = this.load();
    const requests = (s.areaRequests ?? []).filter((r) => r.userId === actor.id);
    const ids = new Set(requests.map((r) => r.id));
    return { requests, events: (s.areaEvents ?? []).filter((e) => ids.has(e.requestId)), rules: s.areaRules ?? DEFAULT_RULES };
  }
  async submitAreaRequest(actor: Actor, input: AreaRequestInput): Promise<AreaRequest> {
    if (actor.role !== "teacher" && actor.role !== "physiotherapist") throw new Error("Este tipo de conta não pede área profissional.");
    const why = areaRequestProblem(input);
    if (why) throw new Error(why);
    const s = this.load();
    const list = s.areaRequests ?? [];
    const now = new Date().toISOString();
    const council = input.council;
    const data = {
      profession: input.profession,
      council,
      registryNumber: council ? normalizeRegistry(input.registryNumber) : null,
      registryUf: council ? input.registryUf.trim().toUpperCase() : null,
      note: input.note.trim(),
    };
    let r = list.find((x) => x.userId === actor.id && x.area === input.area);
    let action: AreaEvent["action"] = "enviado";
    if (r) {
      const same = r.profession === data.profession && r.council === data.council && r.registryNumber === data.registryNumber && r.registryUf === data.registryUf;
      if (r.status === "aprovado" && same) {
        Object.assign(r, { note: data.note, correction: null, correctionSubmittedAt: null });
        this.commit(s);
        return r;
      }
      if (r.status === "aprovado") {
        Object.assign(r, {
          note: data.note,
          correction: { profession: data.profession, council: data.council, registryNumber: data.registryNumber, registryUf: data.registryUf },
          correctionSubmittedAt: now,
          correctionRefusal: null,
          submissionCount: r.submissionCount + 1,
        });
        s.areaEvents = [...(s.areaEvents ?? []), { id: newId("ev"), requestId: r.id, area: r.area, action: "correcao_enviada", actorId: actor.id, reason: null, createdAt: now }];
        this.commit(s);
        return r;
      }
      Object.assign(r, data, { status: "pendente", decisionReason: null, ruleId: null, decidedBy: null, decidedAt: null, correction: null, correctionSubmittedAt: null, correctionRefusal: null, submissionCount: r.submissionCount + 1, submittedAt: now });
      action = "reenviado";
    } else {
      r = { id: newId("ar"), userId: actor.id, area: input.area, status: "pendente", ...data, decisionReason: null, ruleId: null, decidedBy: null, decidedAt: null, submissionCount: 1, submittedAt: now, correction: null, correctionSubmittedAt: null, correctionRefusal: null };
      list.push(r);
    }
    s.areaRequests = list;
    s.areaEvents = [...(s.areaEvents ?? []), { id: newId("ev"), requestId: r.id, area: r.area, action, actorId: actor.id, reason: null, createdAt: now }];
    this.commit(s);
    return r;
  }
  async adminListAreaRequests(actor: Actor): Promise<AdminAreaOverview> {
    if (actor.role !== "admin") deny("access.manage", "Acesso administrativo necessário.");
    const s = this.load();
    const who = (id: string) => DEMO_ACTORS.find((a) => a.id === id);
    return {
      items: (s.areaRequests ?? []).map((r) => ({ ...r, fullName: who(r.userId)?.name ?? r.userId, email: `${r.userId}@demonstracao.invalid` })),
      events: s.areaEvents ?? [],
      rules: s.areaRules ?? DEFAULT_RULES,
    };
  }
  async adminDecideAreaRequest(actor: Actor, id: string, decision: "aprovado" | "recusado", reason: string): Promise<AreaRequest> {
    if (actor.role !== "admin") deny("access.manage", "Acesso administrativo necessário.");
    const s = this.load();
    const r = (s.areaRequests ?? []).find((x) => x.id === id);
    if (!r) throw new Error("Pedido não encontrado.");
    const text = reason.trim();
    if (decision === "recusado" && text.length < 5) throw new Error("Explique o motivo da recusa para o profissional poder corrigir.");
    const rules = s.areaRules ?? DEFAULT_RULES;
    if (decision === "aprovado") {
      const why = approvalBlocker(rules, r);
      if (why) throw new Error(why);
    }
    const now = new Date().toISOString();
    Object.assign(r, { status: decision, decisionReason: text || null, ruleId: decision === "aprovado" ? ruleFor(rules, r.area, r.profession, r.council)!.id : null, decidedBy: actor.id, decidedAt: now });
    if (decision === "recusado") Object.assign(r, { correction: null, correctionSubmittedAt: null });
    s.areaEvents = [...(s.areaEvents ?? []), { id: newId("ev"), requestId: r.id, area: r.area, action: decision, actorId: actor.id, reason: text || null, createdAt: now }];
    this.commit(s);
    return r;
  }
  async adminDecideAreaCorrection(actor: Actor, id: string, decision: "aprovado" | "recusado", reason: string): Promise<AreaRequest> {
    if (actor.role !== "admin") deny("access.manage", "Acesso administrativo necessário.");
    const s = this.load();
    const r = (s.areaRequests ?? []).find((x) => x.id === id);
    if (!r) throw new Error("Pedido não encontrado.");
    if (!r.correction) throw new Error("Não há correção em análise neste pedido.");
    const text = reason.trim();
    const rules = s.areaRules ?? DEFAULT_RULES;
    const now = new Date().toISOString();
    if (decision === "recusado") {
      if (text.length < 5) throw new Error("Explique o motivo da recusa para o profissional poder corrigir.");
      Object.assign(r, { correction: null, correctionSubmittedAt: null, correctionRefusal: text });
    } else {
      const why = correctionBlocker(rules, r);
      if (why) throw new Error(why);
      const c = r.correction;
      Object.assign(r, { ...c, ruleId: ruleFor(rules, r.area, c.profession, c.council)!.id, decidedBy: actor.id, decidedAt: now, decisionReason: null, correction: null, correctionSubmittedAt: null, correctionRefusal: null });
    }
    s.areaEvents = [...(s.areaEvents ?? []), { id: newId("ev"), requestId: r.id, area: r.area, action: decision === "aprovado" ? "correcao_aprovada" : "correcao_recusada", actorId: actor.id, reason: text || null, createdAt: now }];
    this.commit(s);
    return r;
  }
  async adminSetAreaRule(actor: Actor, rule: AreaRule): Promise<AreaRule> {
    if (actor.role !== "admin") deny("access.manage", "Acesso administrativo necessário.");
    const s = this.load();
    const rules = s.areaRules ?? DEFAULT_RULES.map((r) => ({ ...r }));
    const i = rules.findIndex((r) => r.id === rule.id);
    if (i < 0) throw new Error("Regra não encontrada.");
    const before = rules[i];
    const affected = approvalsUnderRule(s.areaRequests ?? [], before.id);
    const why = ruleChangeProblem(before, rule, affected.length);
    if (why) throw new Error(why);
    rules[i] = { ...before, active: rule.active, legalBasis: rule.legalBasis.trim(), sourceUrl: rule.sourceUrl?.trim() || null, verifiedOn: rule.verifiedOn, note: rule.note.trim() };
    if (before.active && !rule.active && affected.length) {
      const now = new Date().toISOString();
      const reason = ruleOffReason(rules[i], rules[i].note);
      for (const r of affected) {
        Object.assign(r, { status: "recusado", decisionReason: reason, ruleId: null, decidedBy: actor.id, decidedAt: now, correction: null, correctionSubmittedAt: null });
      }
      s.areaEvents = [...(s.areaEvents ?? []), ...affected.map((r) => ({ id: newId("ev"), requestId: r.id, area: r.area, action: "regra_desativada" as const, actorId: actor.id, reason, createdAt: now }))];
    }
    s.areaRules = rules;
    this.commit(s);
    return rules[i];
  }

  async listTemplates(actor: Actor, area: Area): Promise<AreaTemplate[]> {
    const s = this.load();
    if (!canUseArea(this.access(s, actor), area)) return [];
    return (s.templates ?? []).filter((t) => t.ownerId === actor.id && t.area === area);
  }
  async saveTemplate(actor: Actor, input: AreaTemplateInput): Promise<AreaTemplate> {
    const s = this.load();
    if (!canUseArea(this.access(s, actor), input.area)) deny("plan.draft", `Sua conta não tem a área ${AREA_LABEL[input.area]} aprovada.`);
    const why = templateProblem(input);
    if (why) throw new Error(why);
    this.assertCanCreate("plan.draft");
    const list = s.templates ?? [];
    const now = new Date().toISOString();
    const existing = input.id ? list.find((t) => t.id === input.id && t.ownerId === actor.id) : undefined;
    if (input.id && !existing) deny("plan.draft", "Modelo não encontrado.");
    const t: AreaTemplate = existing
      ? Object.assign(existing, { modality: input.modality, title: input.title.trim(), description: input.description, sessions: input.sessions, updatedAt: now })
      : { id: newId("md"), ownerId: actor.id, area: input.area, modality: input.modality, title: input.title.trim(), description: input.description, sessions: input.sessions, createdAt: now, updatedAt: now };
    if (!existing) list.push(t);
    s.templates = list;
    this.commit(s);
    return t;
  }
  async deleteTemplate(actor: Actor, id: string): Promise<void> {
    const s = this.load();
    const t = (s.templates ?? []).find((x) => x.id === id && x.ownerId === actor.id);
    if (!t || !canUseArea(this.access(s, actor), t.area)) deny("plan.draft", "Modelo não encontrado.");
    s.templates = (s.templates ?? []).filter((x) => x.id !== id);
    this.commit(s);
  }

  static actors = DEMO_ACTORS;
}
