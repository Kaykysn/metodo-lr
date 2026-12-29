export const STUDIO_TZ = "America/Sao_Paulo";

export interface WeeklySlot {
  id: string;
  traineeId: string;
  weekday: number;
  startTime: string;
  durationMin: number;
}

export type SessionChangeKind = "avulso" | "remarcacao" | "cancelamento";

export interface SessionChange {
  id: string;
  traineeId: string;
  kind: SessionChangeKind;
  originalAt: string | null;
  scheduledAt: string | null;
  durationMin: number;
  note: string;
  createdAt: string;
}

export interface FollowUpNote {
  id: string;
  traineeId: string;
  occurredOn: string;
  sessionAt: string | null;
  studentReport: string;
  professionalNote: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUpData {
  slots: WeeklySlot[];
  changes: SessionChange[];
  notes: FollowUpNote[];
}

export type AppointmentSource = "habitual" | "avulso" | "remarcado" | "cancelado";

export interface Appointment {
  key: string;
  at: string;
  durationMin: number;
  source: AppointmentSource;
  originalAt: string | null;
  changeId: string | null;
  note: string;
}

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;
export const OCCURRENCE_LABEL: Record<string, string> = {
  agendada: "Agendada", reposicao: "Reposição", cancelada: "Cancelada", perdida: "Falta", remarcada: "Remarcada", realizada: "Realizada",
};
export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

const partsFmt = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = partsFmt.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    partsFmt.set(tz, f);
  }
  return f;
}

export function localParts(ms: number, tz = STUDIO_TZ): { date: string; time: string; weekday: number } {
  const p = Object.fromEntries(fmt(tz).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  const [y, m, d] = date.split("-").map(Number);
  return { date, time: `${p.hour}:${p.minute}`, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

function offsetMs(ms: number, tz: string): number {
  const p = Object.fromEntries(fmt(tz).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

export function zonedToUtc(date: string, time: string, tz = STUDIO_TZ): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let t = guess - offsetMs(guess, tz);
  t = guess - offsetMs(t, tz);
  return t;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function formatAppointment(iso: string, tz = STUDIO_TZ): string {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: tz, weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function isValidTime(t: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function upcomingAppointments(
  data: Pick<FollowUpData, "slots" | "changes">,
  opts: { fromMs: number; days?: number; limit?: number; includeCanceled?: boolean; tz?: string }
): Appointment[] {
  const tz = opts.tz ?? STUDIO_TZ;
  const days = opts.days ?? 28;
  const until = opts.fromMs + days * 864e5;
  const byOriginal = new Map<number, SessionChange>();
  for (const c of data.changes) if (c.originalAt) byOriginal.set(Date.parse(c.originalAt), c);

  const out: Appointment[] = [];
  const startDate = localParts(opts.fromMs, tz).date;
  for (let i = 0; i <= days; i++) {
    const date = addDays(startDate, i);
    const [y, m, d] = date.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    for (const s of data.slots) {
      if (s.weekday !== weekday) continue;
      const at = zonedToUtc(date, s.startTime, tz);
      if (at + s.durationMin * 6e4 <= opts.fromMs || at > until) continue;
      const change = byOriginal.get(at);
      if (change?.kind === "remarcacao") continue;
      if (change?.kind === "cancelamento") {
        if (opts.includeCanceled) out.push({ key: `c:${change.id}`, at: new Date(at).toISOString(), durationMin: s.durationMin, source: "cancelado", originalAt: new Date(at).toISOString(), changeId: change.id, note: change.note });
        continue;
      }
      out.push({ key: `h:${s.id}:${at}`, at: new Date(at).toISOString(), durationMin: s.durationMin, source: "habitual", originalAt: new Date(at).toISOString(), changeId: null, note: "" });
    }
  }
  for (const c of data.changes) {
    if (c.kind === "cancelamento" || !c.scheduledAt) continue;
    const at = Date.parse(c.scheduledAt);
    if (at + c.durationMin * 6e4 <= opts.fromMs || at > until) continue;
    out.push({ key: `x:${c.id}`, at: new Date(at).toISOString(), durationMin: c.durationMin, source: c.kind === "avulso" ? "avulso" : "remarcado", originalAt: c.originalAt, changeId: c.id, note: c.note });
  }
  out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return opts.limit ? out.slice(0, opts.limit) : out;
}

export function sortNotes(notes: FollowUpNote[]): FollowUpNote[] {
  const key = (n: FollowUpNote) => n.sessionAt ?? `${n.occurredOn}T23:59:59.999Z`;
  return [...notes].sort((a, b) => (b.occurredOn.localeCompare(a.occurredOn)) || key(b).localeCompare(key(a)) || b.createdAt.localeCompare(a.createdAt));
}

export function weekStartOf(date: Date | string, tz: string = STUDIO_TZ): string {
  const day = typeof date === "string" ? date.slice(0, 10) : localParts(date.getTime(), tz).date;
  const [y, m, d] = day.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(day, -((dow + 6) % 7));
}

export function acceptsFeedback(o: { status: string; scheduledAt: string }, now = Date.now()): boolean {
  return o.status === "realizada" || ((o.status === "agendada" || o.status === "reposicao") && new Date(o.scheduledAt).getTime() < now);
}

type OccurrenceLike = { id: string; status: string; weekStart: string; rescheduledFrom?: string | null };

export function canReplace(o: OccurrenceLike, all: OccurrenceLike[], now = Date.now()): boolean {
  return o.status === "cancelada"
    && zonedToUtc(addDays(o.weekStart, 7), "00:00") > now
    && !all.some((x) => x.rescheduledFrom === o.id && ["agendada", "reposicao", "realizada"].includes(x.status));
}

export function nextLessons<T extends { studentScheduleId: string | null; scheduledAt: string }>(lessons: T[], scheduleId: string, now = Date.now(), limit = 3): T[] {
  return lessons
    .filter((o) => o.studentScheduleId === scheduleId && Date.parse(o.scheduledAt) >= now)
    .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt))
    .slice(0, limit);
}

export function replacementSlots<T extends { weekday: number; startTime: string }>(slots: T[], weekStart: string, now = Date.now()): (T & { date: string })[] {
  return slots
    .map((s) => ({ ...s, date: addDays(weekStart, (s.weekday + 6) % 7) }))
    .filter((s) => zonedToUtc(s.date, s.startTime) > now)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}
