export interface AnatomyViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AnatomyAsset {
  src: string;
  width: number;
  height: number;
  sheet: AnatomyViewBox;
  credit: string;
  reviewedBy: string | null;
}

export const ANATOMY_SHEET = {
  src: "/images/anatomia-corpo.png",
  width: 1536,
  height: 1024,
} as const;

export const ANATOMY_VIEWBOX = { w: 560, h: 1024 } as const;

export const ANATOMY_CONTENT_BOX: AnatomyViewBox = { x: 16, y: 6, w: 520, h: 998 };

export const ANATOMY_ASSETS: Record<"anterior" | "posterior", AnatomyAsset | null> = {
  anterior: {
    src: ANATOMY_SHEET.src,
    width: 523,
    height: 996,
    sheet: { x: 216, y: 8, w: 523, h: 996 },
    credit: "Ilustração anatômica muscular - Método LR",
    reviewedBy: "Leandro Rangel",
  },
  posterior: {
    src: ANATOMY_SHEET.src,
    width: 528,
    height: 996,
    sheet: { x: 784, y: 8, w: 528, h: 996 },
    credit: "Ilustração anatômica muscular - Método LR",
    reviewedBy: "Leandro Rangel",
  },
};

export function anatomyFigureProps(view: "anterior" | "posterior") {
  const asset = ANATOMY_ASSETS[view];
  const box = asset?.sheet ?? { x: 0, y: 0, w: ANATOMY_SHEET.width, h: ANATOMY_SHEET.height };
  return {
    src: ANATOMY_SHEET.src,
    sheetWidth: ANATOMY_SHEET.width,
    sheetHeight: ANATOMY_SHEET.height,
    x: ANATOMY_CONTENT_BOX.x,
    y: ANATOMY_CONTENT_BOX.y,
    width: ANATOMY_CONTENT_BOX.w,
    height: ANATOMY_CONTENT_BOX.h,
    viewBox: `${box.x} ${box.y} ${box.w} ${box.h}`,
  };
}
