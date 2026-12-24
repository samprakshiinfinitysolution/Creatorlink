"use client";

import React from "react";
import PricingTrustedBrands from "@/components/Public/Pricing/TrustedBrands";
import PricingFAQ from "@/components/Public/Pricing/PricingFAQ";
import PricingGrowthCTA from "@/components/Public/Pricing/PricingGrowthCTA";

export default function PricingLivePreview({
  formData = {},
  activeSection = "trustedBrands",
  previewFilter = "active",
}) {
  const showAll = previewFilter === "full" || activeSection === "all";

  return (
    <div className="space-y-2">
      {(showAll || activeSection === "trustedBrands") && (
        <PricingTrustedBrands data={formData.trustedBrands} />
      )}
      {(showAll || activeSection === "faq") && <PricingFAQ data={formData.faq} />}
      {(showAll || activeSection === "growthCta") && (
        <PricingGrowthCTA data={formData.growthCta} />
      )}
    </div>
  );
}
