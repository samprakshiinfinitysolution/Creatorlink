"use client";

import React from "react";
import BrandsHero from "@/components/Public/Brands/BrandsHero";
import CreatorDiscovery from "@/components/Public/Brands/CreatorDiscovery";
import InteractiveJourney from "@/components/Public/Brands/InteractiveJourney";
import BrandFinalCTA from "@/components/Public/Brands/BrandFinalCTA";

export default function BrandsLivePreview({
  formData = {},
  activeSection = "hero",
  previewFilter = "active",
}) {
  const showAll = previewFilter === "full" || activeSection === "all";

  return (
    <div className="space-y-2">
      {(showAll || activeSection === "hero") && <BrandsHero data={formData.hero} />}
      {(showAll || activeSection === "creatorDiscovery") && (
        <CreatorDiscovery data={formData.creatorDiscovery} />
      )}
      {(showAll || activeSection === "interactiveJourney") && (
        <InteractiveJourney data={formData.interactiveJourney} />
      )}
      {(showAll || activeSection === "finalCta") && (
        <BrandFinalCTA data={formData.finalCta} />
      )}
    </div>
  );
}
