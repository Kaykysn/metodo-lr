"use client";

import React from "react";
import clsx from "clsx";
import HeroXRay from "./HeroXRay";

export interface HeroShowcaseProps {
  className?: string;
}

export default function HeroShowcase({ className }: HeroShowcaseProps) {
  return (
    <HeroXRay
      className={clsx(className)}
      baseImage="/media/hero-body-base.webp"
      xrayImage="/media/hero-body-xray.webp"
      altBase="Modelo masculino em vista frontal com camadas de pele e musculatura alinhadas"
      aspectRatio="896 / 1114"
    />
  );
}
