export type ModalityType = "weight" | "bodyweight" | "band" | "pilates";

export interface ExerciseSetRecord {
  id: string;
  assessmentId: string;
  exerciseName: string;
  date: string;
  setNumber: number;
  reps: number;
  loadKg: number;
  isCompleted: boolean;
  modality: ModalityType;
  notes?: string;
}

export interface WeeklyVolumeBucket {
  weekIndex: number;
  weekLabel: string;
  startDate: string;
  endDate: string;
  isPartial: boolean;
  completedSetsCount: number;
  totalReps: number;
  volumeKg: number;
  hasNonWeightActivities: boolean;
  sets: ExerciseSetRecord[];
}

export interface MonthlyVolumeSummary {
  monthKey: string;
  monthLabel: string;
  totalVolumeKg: number;
  totalCompletedSets: number;
  totalReps: number;
  weeks: WeeklyVolumeBucket[];
  comparisonMonthKey?: string;
  growthPercentage?: number | null;
  hasZeroBaseline: boolean;
}

export function formatKgPtBR(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);
}

export function calculateSetVolume(set: ExerciseSetRecord): number {
  if (!set.isCompleted) return 0;
  if (set.modality !== "weight") return 0;
  return set.reps * set.loadKg;
}

export function aggregateMonthlyVolume(
  sets: ExerciseSetRecord[],
  yearMonth: string,
  comparisonSets?: ExerciseSetRecord[],
  comparisonMonth?: string
): MonthlyVolumeSummary {
  const [yearStr, monthStr] = yearMonth.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);

  const monthSets = sets.filter((s) => {
    return s.date.startsWith(yearMonth);
  });

  const daysInMonth = new Date(year, month, 0).getDate();

  const weeks: WeeklyVolumeBucket[] = [];
  let currentDay = 1;
  let weekIndex = 1;

  while (currentDay <= daysInMonth) {
    const startDateObj = new Date(year, month - 1, currentDay);
    const dayOfWeek = startDateObj.getDay(); 
    const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
    const endDay = Math.min(daysInMonth, currentDay + daysUntilSunday);

    const startIso = `${yearStr}-${monthStr.padStart(2, "0")}-${String(currentDay).padStart(2, "0")}`;
    const endIso = `${yearStr}-${monthStr.padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;

    const isPartial = (currentDay === 1 && dayOfWeek !== 1) || (endDay === daysInMonth && new Date(year, month - 1, endDay).getDay() !== 0);

    const startFormatted = `${String(currentDay).padStart(2, "0")}/${monthStr.padStart(2, "0")}`;
    const endFormatted = `${String(endDay).padStart(2, "0")}/${monthStr.padStart(2, "0")}`;

    const weekSets = monthSets.filter((s) => s.date >= startIso && s.date <= endIso);
    
    let weekVolume = 0;
    let completedSetsCount = 0;
    let totalReps = 0;
    let hasNonWeightActivities = false;

    for (const set of weekSets) {
      if (set.modality !== "weight") {
        hasNonWeightActivities = true;
      }
      if (set.isCompleted) {
        completedSetsCount++;
        totalReps += set.reps;
        weekVolume += calculateSetVolume(set);
      }
    }

    weeks.push({
      weekIndex,
      weekLabel: `Semana ${weekIndex} (${startFormatted} - ${endFormatted})${isPartial ? " [parcial]" : ""}`,
      startDate: startIso,
      endDate: endIso,
      isPartial,
      completedSetsCount,
      totalReps,
      volumeKg: weekVolume,
      hasNonWeightActivities,
      sets: weekSets,
    });

    currentDay = endDay + 1;
    weekIndex++;
  }

  const totalVolumeKg = weeks.reduce((acc, w) => acc + w.volumeKg, 0);
  const totalCompletedSets = weeks.reduce((acc, w) => acc + w.completedSetsCount, 0);
  const totalReps = weeks.reduce((acc, w) => acc + w.totalReps, 0);

  const monthDate = new Date(year, month - 1, 1);
  const monthName = monthDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  let growthPercentage: number | null = null;
  let hasZeroBaseline = false;

  if (comparisonMonth && comparisonSets) {
    const compSummary = aggregateMonthlyVolume(comparisonSets, comparisonMonth);
    if (compSummary.totalVolumeKg === 0) {
      hasZeroBaseline = true;
      growthPercentage = null;
    } else {
      growthPercentage = ((totalVolumeKg - compSummary.totalVolumeKg) / compSummary.totalVolumeKg) * 100;
    }
  }

  return {
    monthKey: yearMonth,
    monthLabel: capitalizedMonth,
    totalVolumeKg,
    totalCompletedSets,
    totalReps,
    weeks,
    comparisonMonthKey: comparisonMonth,
    growthPercentage,
    hasZeroBaseline,
  };
}

export const FIXTURE_EXERCISE_SETS_FEB_2027: ExerciseSetRecord[] = [
  { id: "s-01", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-02", setNumber: 1, reps: 10, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "s-02", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-02", setNumber: 2, reps: 10, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "s-03", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-02", setNumber: 3, reps: 10, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "s-04", assessmentId: "demo-tre-5831", exerciseName: "Ponte Glútea com Elástico", date: "2027-02-02", setNumber: 1, reps: 15, loadKg: 0, isCompleted: true, modality: "band" },
  { id: "s-05", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-02-05", setNumber: 1, reps: 10, loadKg: 15, isCompleted: true, modality: "weight" },
  { id: "s-06", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-02-05", setNumber: 2, reps: 10, loadKg: 15, isCompleted: true, modality: "weight" },
  { id: "s-07", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-02-05", setNumber: 3, reps: 10, loadKg: 15, isCompleted: true, modality: "weight" },
  { id: "s-08", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-02-05", setNumber: 4, reps: 10, loadKg: 15, isCompleted: false, modality: "weight", notes: "Série omitida por controle de fadiga" },

  { id: "s-09", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-09", setNumber: 1, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "s-10", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-09", setNumber: 2, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "s-11", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-09", setNumber: 3, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "s-12", assessmentId: "demo-tre-5831", exerciseName: "Supino Halteres (Total)", date: "2027-02-12", setNumber: 1, reps: 10, loadKg: 20, isCompleted: true, modality: "weight" },
  { id: "s-13", assessmentId: "demo-tre-5831", exerciseName: "Supino Halteres (Total)", date: "2027-02-12", setNumber: 2, reps: 15, loadKg: 20, isCompleted: true, modality: "weight" },

  { id: "s-14", assessmentId: "demo-tre-5831", exerciseName: "Terra Romeno", date: "2027-02-16", setNumber: 1, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "s-15", assessmentId: "demo-tre-5831", exerciseName: "Terra Romeno", date: "2027-02-16", setNumber: 2, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "s-16", assessmentId: "demo-tre-5831", exerciseName: "Terra Romeno", date: "2027-02-16", setNumber: 3, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "s-17", assessmentId: "demo-tre-5831", exerciseName: "Remada Curvada", date: "2027-02-19", setNumber: 1, reps: 10, loadKg: 20, isCompleted: true, modality: "weight" },
  { id: "s-18", assessmentId: "demo-tre-5831", exerciseName: "Remada Curvada", date: "2027-02-19", setNumber: 2, reps: 10, loadKg: 20, isCompleted: true, modality: "weight" },
  { id: "s-19", assessmentId: "demo-tre-5831", exerciseName: "Prancha Frontal", date: "2027-02-19", setNumber: 1, reps: 1, loadKg: 0, isCompleted: true, modality: "bodyweight" },

  { id: "s-20", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-23", setNumber: 1, reps: 10, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "s-21", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-23", setNumber: 2, reps: 10, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "s-22", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-23", setNumber: 3, reps: 10, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "s-23", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-02-23", setNumber: 4, reps: 10, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "s-24", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-02-26", setNumber: 1, reps: 10, loadKg: 20, isCompleted: true, modality: "weight" },
  { id: "s-25", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-02-26", setNumber: 2, reps: 10, loadKg: 20, isCompleted: true, modality: "weight" },
  { id: "s-26", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-02-26", setNumber: 3, reps: 10, loadKg: 20, isCompleted: true, modality: "weight" },
];

export const FIXTURE_EXERCISE_SETS_MAR_2027: ExerciseSetRecord[] = [
  { id: "m-01", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-03-02", setNumber: 1, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "m-02", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-03-02", setNumber: 2, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "m-03", assessmentId: "demo-tre-5831", exerciseName: "Agachamento Caixa", date: "2027-03-02", setNumber: 3, reps: 10, loadKg: 30, isCompleted: true, modality: "weight" },
  { id: "m-04", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-03-05", setNumber: 1, reps: 12, loadKg: 25, isCompleted: true, modality: "weight" },
  { id: "m-05", assessmentId: "demo-tre-5831", exerciseName: "Leg Press Horizontal", date: "2027-03-05", setNumber: 2, reps: 12, loadKg: 25, isCompleted: true, modality: "weight" },
];

export const ALL_FIXTURE_SETS = [
  ...FIXTURE_EXERCISE_SETS_FEB_2027,
  ...FIXTURE_EXERCISE_SETS_MAR_2027,
];
