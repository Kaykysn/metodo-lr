"use client";

import React from "react";
import clsx from "clsx";
import HeroXRay from "./HeroXRay";

export interface HeroShowcaseProps {
  className?: string;
}

export default function HeroShowcase({ className }: HeroShowcaseProps) {
  return (
    <div className={clsx("h-full", className)}>
      <HeroXRay className="h-full" revealRadius={200} breathingEnabled showInteractiveHint />
    </div>
  );
}
