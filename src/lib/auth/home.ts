export const LOGIN_EMAIL_KEY = "lr_login_email";

export function homeFor(role: string | null | undefined): "/aluno" | "/app" {
  return role === "practitioner" ? "/aluno" : "/app";
}

export function destinationFor(role: string | null | undefined, next: string | null): string {
  const home = homeFor(role);
  if (!next) return home;
  if (next === "/conta" || next.startsWith("/conta/")) return next;
  if (home === "/aluno") return next === "/aluno" || next.startsWith("/aluno/") ? next : home;
  return next === "/aluno" || next.startsWith("/aluno/") ? home : next;
}
