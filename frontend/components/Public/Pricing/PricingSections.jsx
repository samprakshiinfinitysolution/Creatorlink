"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import PricingPlans from "@/components/Public/Pricing/PricingPlans";
import PricingCTA from "@/components/Public/Pricing/PricingCTA";
import TrustedBrands from "@/components/Public/Pricing/TrustedBrands";
import PricingCreatorDiscovery from "@/components/Public/Pricing/PricingCreatorDiscovery";
import PricingFAQ from "@/components/Public/Pricing/PricingFAQ";
import PricingGrowthCTA from "@/components/Public/Pricing/PricingGrowthCTA";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function PricingSections() {
  const { sections } = usePageContent("pricing");

  return (
    <main className="min-h-screen bg-transparent text-foreground overflow-hidden">
      <Navbar />
      <PricingPlans />
      <TrustedBrands data={sections.trustedBrands} />
      <PricingCTA />
      <PricingCreatorDiscovery />
      <PricingFAQ data={sections.faq} />
      <PricingGrowthCTA data={sections.growthCta} />
      <Footer />
    </main>
  );
}
