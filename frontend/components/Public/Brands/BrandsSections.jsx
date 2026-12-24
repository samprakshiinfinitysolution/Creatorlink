"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import BrandsHero from "@/components/Public/Brands/BrandsHero";
import CreatorDiscovery from "@/components/Public/Brands/CreatorDiscovery";
import InteractiveJourney from "@/components/Public/Brands/InteractiveJourney";
import BrandFinalCTA from "@/components/Public/Brands/BrandFinalCTA";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function BrandsSections() {
  const { sections } = usePageContent("brands");

  return (
    <main className="min-h-screen bg-transparent text-foreground overflow-hidden">
      <Navbar />
      <BrandsHero data={sections.hero} />
      <CreatorDiscovery data={sections.creatorDiscovery} />
      <InteractiveJourney data={sections.interactiveJourney} />
      <BrandFinalCTA data={sections.finalCta} />
      <Footer />
    </main>
  );
}
