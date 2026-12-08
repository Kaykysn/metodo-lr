"use client";

import React, { useState } from "react";
import { Calculator, Plus, Trash2 } from "lucide-react";
import { useData } from "@/components/providers/DataProvider";
import { Button, Field, InfoNote, inputClass } from "@/components/ui/primitives";
import { AnswerControl, NumberInput } from "./controls";
import {
  COMPOSITION_METRICS,
  CONFIGURATION_LABEL,
  HYDRATION_LABEL,
  KYLE_2001,
  METHOD_LABEL,
  SEGMENTAL_METRICS,
  SEGMENT_LABEL,
  SEX_LABEL,
  TECHNOLOGY_LABEL,
  calculate,
  calculationIsStale,
  calculationLabel,
  checkEquation,
  compositionId,
  compositionProblems,
  formatCompositionValue,
  phaseAngleName,
  phaseAngles,
  type BiaConfiguration,
  type BiaTechnology,
  type BodyComposition,
  type CompositionMethod,
  type Hydration,
  type RawImpedance,
  type Segment,
  type SegmentalMetric,
  type SegmentalResult,
  type Sex,
} from "@/lib/domain/body-composition";

const ta = `${inputClass} min-h-[88px] py-2`;
const METRIC_LABEL = new Map(COMPOSITION_METRICS.map((m) => [m.key as string, m]));

function parseFrequencies(text: string): number[] {
  return text
    .split(/[;\s]+/)
    .map((x) => Number(x.replace(/,$/, "").replace(",", ".")))
    .filter((x) => Number.isFinite(x) && x > 0);
}

export default function StepComposition({ b, set: rawSet, ro, date }: { b: BodyComposition; set: (p: Partial<BodyComposition>) => void; ro: boolean; date: string }) {
  const { actor } = useData();
  const set = (p: Partial<BodyComposition>) => rawSet(b.responsible || actor.role === "practitioner" ? p : { ...p, responsible: { id: actor.id, name: actor.name } });
  const cond = (p: Partial<BodyComposition["conditions"]>) => set({ conditions: { ...b.conditions, ...p } });
  const [freqText, setFreqText] = useState(() => b.frequenciesKhz.join("; "));
  const bia = b.method === "bioimpedancia";
  const problems = compositionProblems(b);
  const angles = phaseAngles(b);
  const check = checkEquation(b, KYLE_2001);

  const setRaw = (id: string, p: Partial<RawImpedance>) => set({ raw: b.raw.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const setSeg = (id: string, p: Partial<SegmentalResult>) => set({ segmental: b.segmental.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const filled = COMPOSITION_METRICS.filter((m) => b.values[m.key] !== null);

  return (
    <div className="space-y-8">
      <InfoNote>
        Opcional. Registre o que o aparelho mostra, os dados brutos (R e Xc) ou os dois. Campo vazio quer dizer “não medido”, nunca zero. Valores do aparelho e valores calculados pelo site ficam separados. Nada aqui é diagnóstico.
      </InfoNote>

      <section aria-labelledby="cmp-med" className="space-y-4">
        <h3 id="cmp-med" className="text-base font-bold">Medição</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Método" htmlFor="cmp-method">
            <select id="cmp-method" className={inputClass} value={b.method} disabled={ro} onChange={(e) => set({ method: e.target.value as CompositionMethod })}>
              {(Object.keys(METHOD_LABEL) as CompositionMethod[]).map((k) => <option key={k} value={k}>{METHOD_LABEL[k]}</option>)}
            </select>
          </Field>
          <Field label="Data da medição" htmlFor="cmp-date" hint="Vazio usa a data da avaliação.">
            <input id="cmp-date" type="date" className={inputClass} value={b.date || ""} placeholder={date} disabled={ro} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="Horário" htmlFor="cmp-time">
            <input id="cmp-time" type="time" className={inputClass} value={b.conditions.time} disabled={ro} onChange={(e) => cond({ time: e.target.value })} />
          </Field>
          <div>
            <p className="text-sm font-semibold">Responsável</p>
            <p className="mt-2 text-[15px] text-theme-muted">{b.responsible?.name || "Registrado ao salvar"}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={bia ? "Fabricante" : "Fabricante do instrumento"} htmlFor="cmp-maker" hint="Vazio = não informado.">
            <input id="cmp-maker" className={inputClass} value={b.manufacturer} disabled={ro} maxLength={60} onChange={(e) => set({ manufacturer: e.target.value })} placeholder={bia ? "ex.: InBody, Tanita, Sanny" : "ex.: Cescorf"} />
          </Field>
          <Field label="Modelo" htmlFor="cmp-model" hint="Vazio = não informado.">
            <input id="cmp-model" className={inputClass} value={b.model} disabled={ro} maxLength={80} onChange={(e) => set({ model: e.target.value })} placeholder={bia ? "ex.: 270, BC-601" : "ex.: adipômetro científico"} />
          </Field>
        </div>
        {bia && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Tecnologia" htmlFor="cmp-tech">
              <select id="cmp-tech" className={inputClass} value={b.technology} disabled={ro} onChange={(e) => set({ technology: e.target.value as BiaTechnology })}>
                {(Object.keys(TECHNOLOGY_LABEL) as BiaTechnology[]).map((k) => <option key={k} value={k}>{TECHNOLOGY_LABEL[k]}</option>)}
              </select>
            </Field>
            <Field label="Configuração dos eletrodos" htmlFor="cmp-conf">
              <select id="cmp-conf" className={inputClass} value={b.configuration} disabled={ro} onChange={(e) => set({ configuration: e.target.value as BiaConfiguration })}>
                {(Object.keys(CONFIGURATION_LABEL) as BiaConfiguration[]).map((k) => <option key={k} value={k}>{CONFIGURATION_LABEL[k]}</option>)}
              </select>
            </Field>
            <Field label="Frequências (kHz)" htmlFor="cmp-freq" hint="Separe com ponto e vírgula: 5; 50; 250.">
              <input
                id="cmp-freq"
                className={inputClass}
                inputMode="decimal"
                value={freqText}
                disabled={ro}
                onChange={(e) => setFreqText(e.target.value)}
                onBlur={() => {
                  const list = Array.from(new Set(parseFrequencies(freqText)));
                  setFreqText(list.join("; "));
                  set({ frequenciesKhz: list });
                }}
              />
            </Field>
          </div>
        )}
        <Field label="Protocolo" htmlFor="cmp-prot" hint={bia ? "Preparo, posição, tempo deitado, lado dos eletrodos. Vazio = não informado." : "ex.: Jackson-Pollock 7 dobras. Vazio = não informado."}>
          <input id="cmp-prot" className={inputClass} value={b.protocol} disabled={ro} maxLength={300} onChange={(e) => set({ protocol: e.target.value })} />
        </Field>
      </section>

      <section aria-labelledby="cmp-cond" className="space-y-4">
        <h3 id="cmp-cond" className="text-base font-bold">Condições da medição</h3>
        <p className="text-sm text-theme-muted">Jejum, hidratação, horário e exercício recente mudam o resultado da bioimpedância. Anotar isso ajuda a saber se duas medições podem ser comparadas.</p>
        <div className="grid gap-6 md:grid-cols-3">
          <AnswerControl id="cmp-fasting" legend="Estava em jejum?" value={b.conditions.fasting} disabled={ro} allowNA={false} onChange={(a) => cond({ fasting: a })} />
          <AnswerControl id="cmp-exercise" legend="Fez exercício nas horas anteriores?" value={b.conditions.exerciseBefore} disabled={ro} allowNA={false} onChange={(a) => cond({ exerciseBefore: a })} />
          <Field label="Hidratação nas últimas 24 h" htmlFor="cmp-hyd">
            <select id="cmp-hyd" className={inputClass} value={b.conditions.hydration} disabled={ro} onChange={(e) => cond({ hydration: e.target.value as Hydration })}>
              {(Object.keys(HYDRATION_LABEL) as Hydration[]).map((k) => <option key={k} value={k}>{HYDRATION_LABEL[k]}</option>)}
            </select>
          </Field>
        </div>
      </section>

      <section aria-labelledby="cmp-vals" className="space-y-4">
        <div>
          <h3 id="cmp-vals" className="text-base font-bold">Resultados do aparelho (corpo inteiro)</h3>
          <p className="text-sm text-theme-muted">Copie do laudo, na unidade indicada. Massa livre de gordura e massa muscular são medidas diferentes: preencha cada uma no seu campo.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COMPOSITION_METRICS.map((m) => (
            <Field key={m.key} label={`${m.label} (${m.unit})`} htmlFor={`cmp-${m.key}`}>
              <NumberInput id={`cmp-${m.key}`} min={0} max={m.max} step={m.step} value={b.values[m.key]} disabled={ro} onChange={(v) => set({ values: { ...b.values, [m.key]: v } })} />
            </Field>
          ))}
          {b.values.phaseAngle !== null && (
            <Field label="Frequência do ângulo de fase (kHz)" htmlFor="cmp-pak" hint="Como no laudo; em geral 50 kHz.">
              <NumberInput id="cmp-pak" min={0} max={1000} step={0.1} value={b.phaseAngleKhz} disabled={ro} onChange={(v) => set({ phaseAngleKhz: v })} />
            </Field>
          )}
        </div>
        <p className="text-sm text-theme-muted">Gordura visceral é uma escala própria de cada fabricante: use o número que o aparelho mostra e não compare entre marcas.</p>
        {filled.length > 0 && (
          <details className="rounded-control border border-theme-border p-3">
            <summary className="cursor-pointer text-sm font-semibold">Nomes como aparecem no laudo (opcional)</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {filled.map((m) => (
                <Field key={m.key} label={m.label} htmlFor={`cmp-lbl-${m.key}`}>
                  <input id={`cmp-lbl-${m.key}`} className={inputClass} maxLength={80} value={b.labels[m.key] ?? ""} disabled={ro} placeholder="ex.: Massa magra, SMM" onChange={(e) => set({ labels: { ...b.labels, [m.key]: e.target.value } })} />
                </Field>
              ))}
            </div>
          </details>
        )}
      </section>

      {bia && (
        <section aria-labelledby="cmp-seg" className="space-y-4">
          <div>
            <h3 id="cmp-seg" className="text-base font-bold">Resultados por segmento</h3>
            <p className="text-sm text-theme-muted">Para aparelhos segmentares: um valor por linha, com o segmento e a medida.</p>
          </div>
          {b.segmental.length > 0 && (
            <ul className="space-y-3">
              {b.segmental.map((s, i) => {
                const m = METRIC_LABEL.get(s.metric)!;
                return (
                  <li key={s.id} className="grid items-end gap-3 rounded-control border border-theme-border p-3 sm:grid-cols-[1fr_1fr_140px_1fr_auto]">
                    <Field label="Medida" htmlFor={`sg-m-${s.id}`}>
                      <select id={`sg-m-${s.id}`} className={inputClass} value={s.metric} disabled={ro} onChange={(e) => setSeg(s.id, { metric: e.target.value as SegmentalMetric })}>
                        {SEGMENTAL_METRICS.map((k) => <option key={k} value={k}>{METRIC_LABEL.get(k)!.label}</option>)}
                      </select>
                    </Field>
                    <Field label="Segmento" htmlFor={`sg-s-${s.id}`}>
                      <select id={`sg-s-${s.id}`} className={inputClass} value={s.segment} disabled={ro} onChange={(e) => setSeg(s.id, { segment: e.target.value as SegmentalResult["segment"] })}>
                        {(Object.keys(SEGMENT_LABEL) as Segment[]).filter((k) => k !== "corpo_inteiro").map((k) => <option key={k} value={k}>{SEGMENT_LABEL[k]}</option>)}
                      </select>
                    </Field>
                    <Field label={`Valor (${m.unit})`} htmlFor={`sg-v-${s.id}`}>
                      <NumberInput id={`sg-v-${s.id}`} min={0} max={m.max} step={0.1} value={s.value} disabled={ro} onChange={(v) => setSeg(s.id, { value: v })} />
                    </Field>
                    <Field label="Nome no laudo" htmlFor={`sg-l-${s.id}`}>
                      <input id={`sg-l-${s.id}`} className={inputClass} maxLength={80} value={s.reportLabel} disabled={ro} onChange={(e) => setSeg(s.id, { reportLabel: e.target.value })} />
                    </Field>
                    {!ro && (
                      <Button variant="ghost" aria-label={`Remover linha ${i + 1} dos segmentos`} onClick={() => set({ segmental: b.segmental.filter((x) => x.id !== s.id) })}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!ro && (
            <Button variant="secondary" size="sm" onClick={() => set({ segmental: [...b.segmental, { id: compositionId("sg"), metric: "leanMassKg", segment: "braco_direito", value: null, reportLabel: "" }] })}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar valor por segmento
            </Button>
          )}
        </section>
      )}

      {bia && (
        <section aria-labelledby="cmp-raw" className="space-y-4">
          <div>
            <h3 id="cmp-raw" className="text-base font-bold">Dados brutos: resistência (R) e reatância (Xc)</h3>
            <p className="text-sm text-theme-muted">Em ohms (Ω). Cada linha é uma leitura: uma frequência e um segmento. Pode deixar em branco se o aparelho não mostra.</p>
          </div>
          {b.raw.length > 0 && (
            <ul className="space-y-3">
              {b.raw.map((r, i) => (
                <li key={r.id} className="grid items-end gap-3 rounded-control border border-theme-border p-3 sm:grid-cols-[120px_1fr_1fr_1fr_auto]">
                  <Field label="Frequência (kHz)" htmlFor={`rw-f-${r.id}`}>
                    <NumberInput id={`rw-f-${r.id}`} min={0} max={1000} step={0.1} value={r.frequencyKhz} disabled={ro} onChange={(v) => setRaw(r.id, { frequencyKhz: v })} />
                  </Field>
                  <Field label="Segmento" htmlFor={`rw-s-${r.id}`}>
                    <select id={`rw-s-${r.id}`} className={inputClass} value={r.segment} disabled={ro} onChange={(e) => setRaw(r.id, { segment: e.target.value as Segment })}>
                      {(Object.keys(SEGMENT_LABEL) as Segment[]).map((k) => <option key={k} value={k}>{SEGMENT_LABEL[k]}</option>)}
                    </select>
                  </Field>
                  <Field label="R (Ω)" htmlFor={`rw-r-${r.id}`}>
                    <NumberInput id={`rw-r-${r.id}`} min={0} max={5000} step={0.1} value={r.resistanceOhm} disabled={ro} onChange={(v) => setRaw(r.id, { resistanceOhm: v })} />
                  </Field>
                  <Field label="Xc (Ω)" htmlFor={`rw-x-${r.id}`}>
                    <NumberInput id={`rw-x-${r.id}`} min={0} max={1000} step={0.1} value={r.reactanceOhm} disabled={ro} onChange={(v) => setRaw(r.id, { reactanceOhm: v })} />
                  </Field>
                  {!ro && (
                    <Button variant="ghost" aria-label={`Remover leitura ${i + 1}`} onClick={() => set({ raw: b.raw.filter((x) => x.id !== r.id) })}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!ro && (
            <Button variant="secondary" size="sm" onClick={() => set({ raw: [...b.raw, { id: compositionId("rw"), frequencyKhz: b.frequenciesKhz.length === 1 ? b.frequenciesKhz[0] : 50, segment: "corpo_inteiro", resistanceOhm: null, reactanceOhm: null }] })}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar leitura
            </Button>
          )}
          {angles.length > 0 && (
            <div className="rounded-control border border-theme-border p-3">
              <p className="text-sm font-semibold">Ângulo de fase calculado pelo site</p>
              <p className="mb-2 text-sm text-theme-muted">atan2(Xc, R) × 180/π, com R e Xc da mesma leitura. Não é uma estimativa de composição.</p>
              <ul className="space-y-1 text-[15px]">
                {angles.map((p) => <li key={p.rawId} className="tabular">{phaseAngleName(p.frequencyKhz, p.segment)}: {p.degrees.toLocaleString("pt-BR")}°</li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      {bia && (
        <section aria-labelledby="cmp-eq" className="space-y-4">
          <div>
            <h3 id="cmp-eq" className="text-base font-bold">Estimativa por equação</h3>
            <p className="text-sm text-theme-muted">Só fica disponível quando a medição atende a todas as condições em que a equação foi validada.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Sexo" htmlFor="cmp-sex">
              <select id="cmp-sex" className={inputClass} value={b.subject.sex} disabled={ro} onChange={(e) => set({ subject: { ...b.subject, sex: e.target.value as Sex } })}>
                {(Object.keys(SEX_LABEL) as Sex[]).map((k) => <option key={k} value={k}>{SEX_LABEL[k]}</option>)}
              </select>
            </Field>
            <Field label="Idade (anos)" htmlFor="cmp-age">
              <NumberInput id="cmp-age" min={0} max={120} value={b.subject.ageYears} disabled={ro} onChange={(v) => set({ subject: { ...b.subject, ageYears: v } })} />
            </Field>
            <AnswerControl id="cmp-healthy" legend="Adulto saudável?" help="Sem doença ou condição que altere a água do corpo." value={b.subject.healthyAdult} disabled={ro} allowNA={false} onChange={(a) => set({ subject: { ...b.subject, healthyAdult: a } })} />
          </div>
          <div className="space-y-2 rounded-control border border-theme-border p-4 text-sm">
            <p className="font-semibold text-[15px]">{KYLE_2001.output.label}: {KYLE_2001.name}</p>
            <p className="text-theme-muted">{KYLE_2001.formula}.</p>
            <p className="text-theme-muted">
              Vale para {KYLE_2001.frequencyKhz} kHz, {CONFIGURATION_LABEL[KYLE_2001.configuration].toLowerCase()}. População de validação: {KYLE_2001.population}. Desenvolvida com {KYLE_2001.developedWith}. {KYLE_2001.accuracy}.
            </p>
            <a href={KYLE_2001.url} target="_blank" rel="noreferrer noopener" className="font-semibold text-theme-teal underline">Referência (DOI {KYLE_2001.doi})</a>
            {check.ok ? (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <p className="tabular">Resultado possível agora: {check.value.toLocaleString("pt-BR")} kg</p>
                {!ro && (
                  <Button size="sm" onClick={() => { const c = calculate(b, KYLE_2001); if (c) set({ calculations: [...b.calculations.filter((x) => x.equationId !== c.equationId), c] }); }}>
                    <Calculator className="h-4 w-4" aria-hidden="true" /> Guardar estimativa
                  </Button>
                )}
              </div>
            ) : (
              <div className="pt-1">
                <p className="font-semibold">Cálculo indisponível nesta medição:</p>
                <ul className="list-disc pl-5 text-theme-muted">{check.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                <p className="mt-1 text-theme-muted">O registro continua salvo e os valores do aparelho seguem valendo.</p>
              </div>
            )}
          </div>
          {b.calculations.length > 0 && (
            <ul className="space-y-2">
              {b.calculations.map((c) => {
                const stale = calculationIsStale(b, c);
                return (
                  <li key={c.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-control border p-3 text-[15px] ${stale ? "border-status-caution-border bg-status-caution-bg" : "border-theme-border"}`}>
                    <span className="tabular">
                      <strong>{formatCompositionValue(c.metric, c.value)}</strong> · estimativa por {calculationLabel(c)}
                      {stale && <span className="block text-sm text-status-caution-fg">Os dados mudaram depois deste cálculo. Guarde de novo ou remova.</span>}
                    </span>
                    {!ro && (
                      <Button variant="ghost" size="sm" onClick={() => set({ calculations: b.calculations.filter((x) => x.id !== c.id) })}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" /> Remover
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {problems.length > 0 && (
        <section aria-labelledby="cmp-prob" aria-live="polite" className="space-y-2">
          <h3 id="cmp-prob" className="text-base font-bold">Conferir antes de concluir</h3>
          <ul className="space-y-1.5 text-sm">
            {problems.map((p) => (
              <li key={p.text} className={`rounded-control border p-2 ${p.level === "erro" ? "border-status-danger-border bg-status-danger-bg text-status-danger-fg" : "border-status-caution-border bg-status-caution-bg text-status-caution-fg"}`}>
                {p.level === "erro" ? "Erro: " : "Atenção: "}
                {p.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Field label="Observações da medição" htmlFor="cmp-note">
        <textarea id="cmp-note" className={ta} value={b.note} disabled={ro} onChange={(e) => set({ note: e.target.value })} />
      </Field>
    </div>
  );
}
