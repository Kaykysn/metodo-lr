import type { Role } from "./roles";
import type { ModalityType } from "@/lib/volume";
import type { BodyComposition } from "./body-composition";
import type { Area } from "./professional-areas";

export type ISODate = string;
export type ISODateTime = string;

export type Answer<T = string> =
  | { state: "unanswered" }
  | { state: "not_assessed"; note?: string }
  | { state: "not_applicable" }
  | { state: "no" }
  | { state: "yes"; value?: T }
  | { state: "value"; value: T };

export const UNANSWERED: Answer = { state: "unanswered" };

export interface Actor {
  id: string;
  name: string;
  role: Role;
  supervisorId?: string;
  traineeId?: string;
}

export interface Trainee {
  id: string;
  ownerId: string;
  code: string;
  displayName: string;
  birthYear?: number;
  goal: string;
  experience: "iniciante" | "intermediario" | "avancado" | "nao_informado";
  createdAt: ISODateTime;
  archivedAt?: ISODateTime | null;
  isDemo: boolean;
  teacherPlanId?: string | null;
  paymentDueDay?: number | null;
  currentCompetence?: string | null;
}

export type SymptomQuality = "dor" | "rigidez" | "formigamento" | "queimacao" | "fraqueza" | "cansaco" | "outro";

export interface SymptomEntry {
  regionId: string;
  intensity: number | null;
  quality: SymptomQuality | null;
  onset: string;
  frequency: "constante" | "intermitente" | "aos_esforcos" | "nao_informado";
  radiates: Answer<string>;
  aggravating: string;
  easing: string;
  note: string;
}

export interface FreeMark {
  id: string;
  view: "anterior" | "posterior";
  x: number;
  y: number;
  note: string;
}

export interface FunctionalTest {
  id: string;
  name: string;
  value: number | null;
  unit: string;
  date: ISODate;
  note: string;
}

export interface AssessmentBlocks {
  essentials: {
    goal: string;
    experience: Trainee["experience"];
    weeklyAvailability: number | null;
    sessionMinutes: number | null;
    equipment: string[];
    routine: string;
  };
  safety: {
    answers: Record<string, Answer>;
    history: string;
    medications: string;
    surgeries: string;
    pregnancy: Answer;
  };
  complaint: {
    hasComplaint: Answer;
    lbpRecovered: Answer;
    summary: string;
    selectedRegions: string[];
    symptoms: SymptomEntry[];
    freeMarks: FreeMark[];
    sleep: string;
    relevantActivities: string;
  };
  functional: {
    tests: FunctionalTest[];
    sitToStandDifficulty: Answer;
    observations: string;
  };
  composition?: BodyComposition;
  synthesis: {
    goals: string[];
    limitations: string;
    nextSteps: string;
    pending: string[];
  };
}

export interface Assessment {
  id: string;
  traineeId: string;
  ownerId: string;
  version: number;
  status: "draft" | "completed";
  date: ISODate;
  blocks: AssessmentBlocks;
  legacy?: Record<string, unknown>;
  updatedAt: ISODateTime;
  isDemo: boolean;
}

export type Dose =
  | { kind: "reps"; sets: number; repsMin: number; repsMax: number }
  | { kind: "time"; sets: number; seconds: number }
  | { kind: "distance"; sets: number; meters: number };

export type Resistance =
  | { kind: "external_kg"; kg: number | null }
  | { kind: "bodyweight" }
  | { kind: "band"; color: string; note: string }
  | { kind: "pilates_springs"; apparatus: string; springs: string; setup: string }
  | { kind: "machine_setting"; setting: string };

export type Effort =
  | { scale: "rpe"; target: number | null }
  | { scale: "rir"; target: number | null }
  | { scale: "none" };

export interface PrescribedExercise {
  id: string;
  exerciseId: string;
  exerciseName?: string;
  exerciseSource?: "lr" | "wger" | "custom";
  dose: Dose;
  resistance: Resistance;
  effort: Effort;
  restSeconds: number | null;
  rangeNote: string;
  regression: string;
  progression: string;
  cues: string;
  reviewCriteria: string;
  privateNote: string;
  tempo?: string;
  holdSeconds?: number | null;
  rehab?: RehabContext;
  adaptation?: string;
}

export interface RehabContext {
  phase: string;
  restrictions: string;
  symptomsDuring: string;
  symptomsAfter: string;
  toleratedRange: string;
  progressionCriterion: string;
}

export interface TrainingSession {
  id: string;
  name: string;
  items: PrescribedExercise[];
  modality?: string;
  notes?: string;
}

export type PlanStatus = "draft" | "approved" | "published" | "superseded";

export interface PlanVersion {
  id: string;
  planId: string;
  number: number;
  status: PlanStatus;
  sessions: TrainingSession[];
  sourceAssessmentId: string | null;
  sourceAssessmentVersion: number | null;
  suggestionTrace: SuggestionTrace | null;
  manualDraft: boolean;
  authorId: string;
  createdAt: ISODateTime;
  approvedBy?: string;
  approvedAt?: ISODateTime;
  publishedAt?: ISODateTime;
  changeNote: string;
}

export interface TrainingPlan {
  id: string;
  traineeId: string;
  ownerId: string;
  area?: Area | null;
  title: string;
  goal: string;
  startDate: ISODate;
  weeks: number;
  frequencyPerWeek: number;
  versions: PlanVersion[];
  isDemo: boolean;
}

export interface ExecutionLog {
  id: string;
  planVersionId: string;
  traineeId: string;
  sessionId: string;
  prescribedId: string;
  date: ISODate;
  setNumber: number;
  reps: number | null;
  seconds: number | null;
  loadKg: number | null;
  modality: ModalityType;
  completed: boolean;
  effortRpe: number | null;
  symptomIntensity: number | null;
  note: string;
}

export interface SuggestionTrace {
  ruleIds: string[];
  ruleVersion: string;
  findingsUsed: string[];
  generatedAt: ISODateTime;
}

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

export interface TeacherPixKey {
  ownerId: string;
  pixKey: string;
  pixKeyType: "cpf" | "cnpj" | "email" | "phone" | "evp" | "aleatoria";
  holderName: string;
  holderDocument: string | null;
  updatedAt: string;
  updatedBy: string;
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
