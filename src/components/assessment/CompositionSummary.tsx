"use client";

import React from "react";
import { formatDateBR } from "@/components/ui/primitives";
import {
  COMPOSITION_METRICS,
  HYDRATION_LABEL,
  SEGMENT_LABEL,
  calculationIsStale,
  calculationLabel,
  compositionProblems,
  formatCompositionValue,
  hasCompositionData,
  instrumentLabel,
  metricName,
  phaseAngleName,
  phaseAngles,
  setupLabel,
  type BodyComposition,
} from "@/lib/domain/body-composition";
import type { Answer } from "@/lib/domain/types";

const answer = (a: Answer) => (a.state === "yes" ? "sim" : a.state === "no" ? "não" : "não informado");

export default function CompositionSummary({ c, fallbackDate }: { c: BodyComposition; fallbackDate: string }) {
  if (!hasCompositionData(c)) return <p className="text-[15px] text-theme-muted">Não medida nesta avaliação.</p>;
  const device = COMPOSITION_METRICS.filter((m) => c.values[m.key] !== null);
  const segs = c.segmental.filter((s) => s.value !== null);
  const angles = phaseAngles(c);
  const errors = compositionProblems(c).filter((p) => p.level === "erro");
  return (
    <div className="space-y-3">
      <p className="text-sm text-theme-muted">
        {instrumentLabel(c)} · {formatDateBR(c.date || fallbackDate)}
        {c.conditions.time && ` às ${c.conditions.time}`}
        {c.responsible?.name && ` · responsável: ${c.responsible.name}`}
      </p>
      <p className="text-sm text-theme-muted">{setupLabel(c)}</p>
      <p className="text-sm text-theme-muted">
        Jejum: {answer(c.conditions.fasting)} · Hidratação: {HYDRATION_LABEL[c.conditions.hydration].toLowerCase()} · Exercício antes: {answer(c.conditions.exerciseBefore)}
      </p>
      {device.length > 0 && (
        <div>
          <p className="text-sm font-semibold">Valores do aparelho</p>
          <ul className="grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-2">
            {device.map((m) => <li key={m.key} className="tabular">{metricName(c, m.key)}: {formatCompositionValue(m.key, c.values[m.key])}</li>)}
          </ul>
        </div>
      )}
      {segs.length > 0 && (
        <div>
          <p className="text-sm font-semibold">Por segmento (aparelho)</p>
          <ul className="grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-2">
            {segs.map((s) => (
              <li key={s.id} className="tabular">
                {COMPOSITION_METRICS.find((m) => m.key === s.metric)!.label}, {SEGMENT_LABEL[s.segment].toLowerCase()}: {formatCompositionValue(s.metric, s.value)}
                {s.reportLabel && <span className="text-theme-muted"> (no laudo: “{s.reportLabel}”)</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {c.raw.length > 0 && (
        <div>
          <p className="text-sm font-semibold">Dados brutos</p>
          <ul className="text-[15px]">
            {c.raw.map((r) => (
              <li key={r.id} className="tabular">
                {r.frequencyKhz === null ? "Frequência não informada" : `${r.frequencyKhz.toLocaleString("pt-BR")} kHz`}, {SEGMENT_LABEL[r.segment].toLowerCase()}: R {r.resistanceOhm === null ? "não medida" : `${r.resistanceOhm.toLocaleString("pt-BR")} Ω`} · Xc {r.reactanceOhm === null ? "não medida" : `${r.reactanceOhm.toLocaleString("pt-BR")} Ω`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {(angles.length > 0 || c.calculations.length > 0) && (
        <div>
          <p className="text-sm font-semibold">Calculado pelo site</p>
          <ul className="text-[15px]">
            {angles.map((p) => <li key={p.rawId} className="tabular">{phaseAngleName(p.frequencyKhz, p.segment)}: {p.degrees.toLocaleString("pt-BR")}° (atan2(Xc, R))</li>)}
            {c.calculations.map((x) => (
              <li key={x.id} className="tabular">
                Estimativa: {formatCompositionValue(x.metric, x.value)} de massa livre de gordura, por {calculationLabel(x)}
                {calculationIsStale(c, x) && <span className="text-status-caution-fg"> (os dados mudaram depois do cálculo)</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {errors.length > 0 && <p className="text-sm text-status-danger-fg">Há {errors.length === 1 ? "um valor" : `${errors.length} valores`} a corrigir na etapa de composição corporal.</p>}
      {c.note && <p className="text-sm text-theme-muted">Observações: {c.note}</p>}
    </div>
  );
}
