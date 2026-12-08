export type Role =
  | "teacher"
  | "pe_student"
  | "practitioner"
  | "admin"
  | "student"
  | "postgraduate"
  | "physiotherapist";

export const ROLE_LABEL: Record<Role, string> = {
  teacher: "Professor(a)",
  pe_student: "Estudante de Educação Física",
  practitioner: "Aluno(a) praticante",
  admin: "Administração",
  student: "Estudante (cadastro antigo, revisar o tipo de conta)",
  postgraduate: "Pós-graduação (cadastro antigo, revisar o tipo de conta)",
  physiotherapist: "Fisioterapeuta (cadastro anterior)",
};

export type Action =
  | "trainee.read"
  | "trainee.write"
  | "assessment.read"
  | "assessment.write"
  | "plan.draft"
  | "plan.approve"
  | "plan.publish"
  | "plan.readPublished"
  | "execution.log"
  | "access.manage";

const MATRIX: Record<Role, Action[]> = {
  teacher: [
    "trainee.read",
    "trainee.write",
    "assessment.read",
    "assessment.write",
    "plan.draft",
    "plan.approve",
    "plan.publish",
    "plan.readPublished",
  ],
  pe_student: ["trainee.read", "trainee.write", "assessment.read", "assessment.write", "plan.draft"],
  practitioner: ["plan.readPublished", "execution.log"],
  admin: ["access.manage"],
  student: ["assessment.read", "assessment.write"],
  postgraduate: ["assessment.read", "assessment.write"],
  physiotherapist: ["trainee.read", "trainee.write", "assessment.read", "assessment.write", "plan.draft", "plan.approve", "plan.publish", "plan.readPublished"],
};

export function can(role: Role, action: Action): boolean {
  return MATRIX[role]?.includes(action) ?? false;
}

export class PermissionError extends Error {
  constructor(public action: Action, public reason: string) {
    super(reason);
    this.name = "PermissionError";
  }
}
