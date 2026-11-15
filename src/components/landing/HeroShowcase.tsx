"use client";

import React from "react";
import HeroXRay from "./HeroXRay";

export default function HeroShowcase() {
  return (
    <div className="tab-fade">
      <HeroXRay revealRadius={200} breathingEnabled showInteractiveHint />
    </div>
  );
}
