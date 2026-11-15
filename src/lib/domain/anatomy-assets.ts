export interface AnatomyAsset {
  src: string;
  width: number;
  height: number;
  credit: string;
  reviewedBy: string | null;
}

export const ANATOMY_ASSETS: Record<"anterior" | "posterior", AnatomyAsset | null> = {
  anterior: {
    src: "/images/anatomia-anterior.png",
    width: 560,
    height: 1024,
    credit: "Ilustração anatômica muscular - Método LR",
    reviewedBy: "Leandro Rangel",
  },
  posterior: {
    src: "/images/anatomia-posterior.png",
    width: 560,
    height: 1024,
    credit: "Ilustração anatômica muscular - Método LR",
    reviewedBy: "Leandro Rangel",
  },
};

export const ANATOMY_VIEWBOX = { w: 560, h: 1024 };
