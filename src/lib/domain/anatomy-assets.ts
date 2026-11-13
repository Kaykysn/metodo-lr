export interface AnatomyAsset {
  src: string;
  width: number;
  height: number;
  credit: string;
  reviewedBy: string | null;
}

export const ANATOMY_ASSETS: Record<"anterior" | "posterior", AnatomyAsset | null> = {
  anterior: null,
  posterior: null,
};

export const ANATOMY_VIEWBOX = { w: 400, h: 1000 };
