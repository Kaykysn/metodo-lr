"use client";

import React, { useId, useState } from "react";

const FAQS = [
  { q: "Para quem é a plataforma?", a: "Para profissionais e estudantes de Educação Física que avaliam, planejam e acompanham treinos. O aluno pode ter um acesso próprio, só para ver o treino aprovado e anotar o que fez." },
  { q: "Quando começam os 30 dias de teste?", a: "No seu primeiro acesso, depois que a equipe aprovar o pedido. Fazer o cadastro não gasta dias do teste." },
  { q: "O sistema monta o treino sozinho?", a: "Não. Ele sugere opções que combinam com a avaliação e mostra o critério e a fonte de cada uma. Quem escolhe os exercícios, define a dose e aprova o treino é você." },
  { q: "A plataforma faz diagnóstico?", a: "Não. O mapa mostra onde o aluno sente o sintoma, mas não diz qual tecido, lesão ou causa está por trás. Um sinal de alerta leva à orientação de procurar avaliação médica. A falta de alerta também não garante que está tudo seguro." },
  { q: "Estudantes podem publicar treinos?", a: "Estudantes trabalham com casos de estudo e preparam rascunhos. Quem aprova e libera o treino para o aluno é o professor responsável." },
  { q: "Onde ficam os dados da demonstração?", a: "Só no seu navegador. São dados inventados, e um botão volta tudo ao início. Não coloque dados reais de alunos na demonstração." },
];

export default function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  return (
    <section id="duvidas" className="lr-section lr-light scroll-mt-20" aria-labelledby="faq-title">
      <div className="lr-wrap lr-faq">
        <div>
          <p className="lr-eyebrow"><span className="lr-rule" aria-hidden="true" /> Dúvidas frequentes</p>
          <h2 id="faq-title" className="lr-display lr-display-lg">Perguntas<br /><em>frequentes.</em></h2>
        </div>
        <div>
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            const pid = `${base}-p${i}`;
            return (
              <details key={f.q} open={isOpen} onToggle={(e) => {
                if (e.currentTarget.open) setOpen(i);
              }}>
                <summary
                  aria-controls={pid}
                  id={`${pid}-b`}
                  onClick={(e) => {
                    e.preventDefault();
                    setOpen(isOpen ? null : i);
                  }}
                >
                  {f.q}
                </summary>
                <p id={pid} role="region" aria-labelledby={`${pid}-b`}>{f.a}</p>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
}
