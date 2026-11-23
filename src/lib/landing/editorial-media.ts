export type EditorialSceneId =
  | "hero"
  | "avaliacao"
  | "planejamento"
  | "acompanhamento"
  | "reavaliacao"
  | "prescricao";

export type EditorialScene = {
  id: EditorialSceneId;
  alt: string;
  foco: string;
  largura: number;
  altura: number;
  foto: string;
  pb: string;
  pontos: string;
  vidro: string;
  vidroPb: string;
};

const BASE = "/images/metodo-lr/";

type SceneInput = Pick<EditorialScene, "id" | "alt" | "foco"> & {
  arquivo?: string;
};

function scene({ id, alt, foco, arquivo = id }: SceneInput): EditorialScene {
  return {
    id,
    alt,
    foco,
    largura: 1672,
    altura: 941,
    foto: `${BASE}${arquivo}.webp`,
    pb: `${BASE}${arquivo}-pb.webp`,
    pontos: `${BASE}${arquivo}-pontos.webp`,
    vidro: `${BASE}${arquivo}-vidro.webp`,
    vidroPb: `${BASE}${arquivo}-vidro-pb.webp`,
  };
}

export const EDITORIAL_SCENES: Record<EditorialSceneId, EditorialScene> = {
  hero: scene({
    id: "hero",
    arquivo: "hero-homem",
    alt: "Atleta em posição de largada, apoiado nas mãos e olhando à frente",
    foco: "62% 30%",
  }),
  avaliacao: scene({
    id: "avaliacao",
    alt: "Professor observa uma aluna durante o agachamento",
    foco: "50% 48%",
  }),
  planejamento: scene({
    id: "planejamento",
    alt: "Profissional prepara o treino em um caderno no estúdio",
    foco: "50% 45%",
  }),
  acompanhamento: scene({
    id: "acompanhamento",
    alt: "Aluna e professora conversam sobre o treino com um tablet",
    foco: "50% 45%",
  }),
  reavaliacao: scene({
    id: "reavaliacao",
    alt: "Profissional registra a observação enquanto o aluno eleva os braços",
    foco: "50% 45%",
  }),
  prescricao: scene({ id: "prescricao", alt: "Detalhe de anilhas e barra no estúdio", foco: "52% 52%" }),
};

export function editorialAspect(scene: EditorialScene): string {
  return `${scene.largura} / ${scene.altura}`;
}
