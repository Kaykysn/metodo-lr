import type { Answer, AssessmentBlocks } from "./types";

export type TriageSeverity = "urgent" | "refer";

export interface TriageQuestion {
  id: string;
  text: string;
  help?: string;
  severity: TriageSeverity;
  guidance: string;
  sourceIds: string[];
}

export const TRIAGE_QUESTIONS: TriageQuestion[] = [
  {
    id: "chest_pain",
    text: "Dor, pressão ou desconforto no peito em repouso ou durante esforço?",
    severity: "urgent",
    guidance: "Pare a sessão. Se o sintoma estiver acontecendo agora, procure atendimento de urgência (SAMU 192). Não comece exercício sem avaliação médica.",
    sourceIds: ["acsm-2015-screening"],
  },
  {
    id: "syncope",
    text: "Desmaio, tontura forte ou falta de ar desproporcional ao esforço?",
    severity: "refer",
    guidance: "Encaminhe para avaliação médica antes de começar ou aumentar o exercício.",
    sourceIds: ["acsm-2015-screening"],
  },
  {
    id: "known_cmr_disease",
    text: "Doença cardiovascular, metabólica (ex.: diabetes) ou renal diagnosticada?",
    help: "Sozinha, não impede o exercício. Se precisa de liberação médica depende da atividade atual e da intensidade planejada.",
    severity: "refer",
    guidance: "Peça liberação médica, seguindo a triagem pré-participação, antes de aumentar a intensidade.",
    sourceIds: ["acsm-2015-screening"],
  },
  {
    id: "saddle_bladder",
    text: "Perda de controle da bexiga ou do intestino, ou dormência na região entre as pernas?",
    severity: "urgent",
    guidance: "Oriente a procurar atendimento médico de urgência IMEDIATAMENTE. Não faça o treino.",
    sourceIds: ["nice-cks-lbp"],
  },
  {
    id: "progressive_neuro",
    text: "Fraqueza ou dormência nas pernas ou braços que está piorando?",
    severity: "refer",
    guidance: "Encaminhe para avaliação médica com prioridade. Não monte treino terapêutico.",
    sourceIds: ["nice-cks-lbp"],
  },
  {
    id: "systemic",
    text: "Febre, perda de peso sem explicação ou histórico de câncer com dor nova?",
    severity: "refer",
    guidance: "Encaminhe para avaliação médica antes de prescrever qualquer coisa ligada à queixa.",
    sourceIds: ["nice-cks-lbp"],
  },
  {
    id: "trauma",
    text: "Queda ou trauma significativo recente na região da queixa?",
    severity: "refer",
    guidance: "Encaminhe para avaliação (pode haver fratura) antes de exercitar a região.",
    sourceIds: ["nice-cks-lbp"],
  },
];

export interface TriageResult {
  status: "incomplete" | "urgent" | "refer" | "none_reported";
  flagged: TriageQuestion[];
  unanswered: TriageQuestion[];
  note: string;
}

const isYes = (a: Answer | undefined) => a?.state === "yes" || a?.state === "value";
const isAnswered = (a: Answer | undefined) => !!a && a.state !== "unanswered";

export function evaluateTriage(safety: AssessmentBlocks["safety"]): TriageResult {
  const flagged = TRIAGE_QUESTIONS.filter((q) => isYes(safety.answers[q.id]));
  const unanswered = TRIAGE_QUESTIONS.filter((q) => !isAnswered(safety.answers[q.id]));
  if (flagged.some((q) => q.severity === "urgent")) {
    return { status: "urgent", flagged, unanswered, note: "Sinal de possível urgência registrado. Siga a orientação abaixo antes de qualquer treino." };
  }
  if (flagged.length) {
    return { status: "refer", flagged, unanswered, note: "Há sinais que pedem avaliação complementar. Sugestões automáticas ficam bloqueadas." };
  }
  if (unanswered.length) {
    return { status: "incomplete", flagged, unanswered, note: `${unanswered.length} pergunta(s) da triagem sem resposta.` };
  }
  return {
    status: "none_reported",
    flagged,
    unanswered,
    note: "Nenhum sinal de alerta foi relatado. Isso não garante que está tudo seguro: o professor define o acompanhamento e os critérios para o caso.",
  };
}
