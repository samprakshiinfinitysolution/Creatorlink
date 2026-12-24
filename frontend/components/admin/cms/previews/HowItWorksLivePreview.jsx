"use client";

import React from "react";
import HowItWorksHero from "@/components/Public/HowItWorks/HowItWorksHero";
import HowItWorksDiscovery from "@/components/Public/HowItWorks/HowItWorksDiscovery";
import HowItWorksCreate from "@/components/Public/HowItWorks/HowItWorksCreate";
import HowItWorksConnection from "@/components/Public/HowItWorks/HowItWorksConnection";
import HowItWorksCreateContent from "@/components/Public/HowItWorks/HowItWorksCreateContent";
import HowItWorksMosaic from "@/components/Public/HowItWorks/HowItWorksMosaic";
import HowItWorksFinalCTA from "@/components/Public/HowItWorks/HowItWorksFinalCTA";

export default function HowItWorksLivePreview({
  formData = {},
  activeSection = "hero",
  previewFilter = "active",
}) {
  const showAll = previewFilter === "full" || activeSection === "all";

  return (
    <div className="space-y-2">
      {(showAll || activeSection === "hero") && <HowItWorksHero data={formData.hero} />}
      {(showAll || activeSection === "discovery") && (
        <HowItWorksDiscovery data={formData.discovery} />
      )}
      {(showAll || activeSection === "create") && (
        <HowItWorksCreate data={formData.create} />
      )}
      {(showAll || activeSection === "connection") && (
        <HowItWorksConnection data={formData.connection} />
      )}
      {(showAll || activeSection === "createContent") && (
        <HowItWorksCreateContent data={formData.createContent} />
      )}
      {(showAll || activeSection === "mosaic") && (
        <HowItWorksMosaic data={formData.mosaic} />
      )}
      {(showAll || activeSection === "finalCta") && (
        <HowItWorksFinalCTA data={formData.finalCta} />
      )}
    </div>
  );
}
