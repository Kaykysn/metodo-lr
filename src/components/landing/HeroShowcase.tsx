"use client";

import React from "react";
import clsx from "clsx";
import HeroXRay from "./HeroXRay";

export interface HeroShowcaseProps {
  className?: string;
}

export default function HeroShowcase({ className }: HeroShowcaseProps) {
  return <HeroXRay className={clsx(className)} />;
}
