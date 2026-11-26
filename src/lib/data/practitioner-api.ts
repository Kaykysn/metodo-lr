import { callFunction } from "@/lib/supabase/functions";
import type { MailOutcome, MailStatus } from "@/lib/data/admin-api";

export type PractitionerStatus = "none" | "invited" | "active" | "blocked";

export interface PractitionerAccess {
  status: PractitionerStatus;
  email?: string | null;
  invited_at?: string | null;
  invite_count?: number;
  email_ok?: boolean | null;
  activated_at?: string | null;
  link_hours: number;
  mail: MailStatus;
}

export interface PractitionerInvite extends PractitionerAccess {
  kind: "invite" | "password";
  emailed: boolean;
  email_outcome: MailOutcome;
  link: string | null;
  link_withheld?: boolean;
  validity: string;
}

export const loadPractitionerAccess = (trainee: string) =>
  callFunction<PractitionerAccess>("practitioner-access", `/${trainee}`);

export const invitePractitioner = (trainee: string, email: string) =>
  callFunction<PractitionerInvite>("practitioner-access", `/${trainee}/invite`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email }),
  });

export const removePractitioner = (trainee: string) =>
  callFunction<PractitionerAccess>("practitioner-access", `/${trainee}/remove`, { method: "POST" });
