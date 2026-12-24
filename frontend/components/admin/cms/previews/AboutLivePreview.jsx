"use client";

import React from "react";
import AboutHero from "@/components/Public/About/AboutHero";
import AboutPrinciples from "@/components/Public/About/AboutPrinciples";
import AboutSharedVision from "@/components/Public/About/AboutSharedVision";
import AboutImpact from "@/components/Public/About/AboutImpact";
import AboutHorizon from "@/components/Public/About/AboutHorizon";

export default function AboutLivePreview({
  formData = {},
  activeSection = "hero",
  previewFilter = "active",
}) {
  const showAll = previewFilter === "full" || activeSection === "all";

  return (
    <div className="space-y-2">
      {(showAll || activeSection === "hero") && <AboutHero data={formData.hero} />}
      {(showAll || activeSection === "principles") && (
        <AboutPrinciples data={formData.principles} />
      )}
      {(showAll || activeSection === "sharedVision") && (
        <div className="bg-[#09090b] text-white rounded-xl overflow-hidden">
          <AboutSharedVision data={formData.sharedVision} />
        </div>
      )}
      {(showAll || activeSection === "impact") && <AboutImpact data={formData.impact} />}
      {(showAll || activeSection === "horizon") && (
        <AboutHorizon data={formData.horizon} />
      )}
    </div>
  );
}
