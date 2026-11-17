export type AuthReaction = "ignore" | "session" | "reload";

export function reactToAuthEvent(event: string, known: string | null | undefined, next: string | null): AuthReaction {
  if (event === "INITIAL_SESSION") return "ignore";
  const samePerson = known !== undefined && known === next;
  if (event === "TOKEN_REFRESHED" && samePerson) return "ignore";
  if (event === "SIGNED_IN" && samePerson) return "ignore";
  if (samePerson) return "session";
  return "reload";
}
