"use client";

import React from "react";
import CreatorsHero from "@/components/Public/Creators/CreatorsHero";
import CreatorIdentity from "@/components/Public/Creators/CreatorIdentity";
import CreatorDiscovery from "@/components/Public/Creators/CreatorDiscovery";
import CreatorCollaboration from "@/components/Public/Creators/CreatorCollaboration";
import CreatorProduction from "@/components/Public/Creators/CreatorProduction";
import CreatorFinalCTA from "@/components/Public/Creators/CreatorFinalCTA";

export default function CreatorsLivePreview({
  formData = {},
  activeSection = "hero",
  previewFilter = "active",
}) {
  const showAll = previewFilter === "full" || activeSection === "all";

  return (
    <div className="space-y-2">
      {(showAll || activeSection === "hero") && <CreatorsHero data={formData.hero} />}
      {(showAll || activeSection === "identity") && (
        <CreatorIdentity data={formData.identity} />
      )}
      {(showAll || activeSection === "discovery") && (
        <CreatorDiscovery data={formData.discovery} />
      )}
      {(showAll || activeSection === "collaboration") && (
        <div className="bg-[#09090b] text-white rounded-xl overflow-hidden">
          <CreatorCollaboration data={formData.collaboration} />
        </div>
      )}
      {(showAll || activeSection === "production") && (
        <CreatorProduction data={formData.production} />
      )}
      {(showAll || activeSection === "finalCta") && (
        <CreatorFinalCTA data={formData.finalCta} />
      )}
    </div>
  );
}
