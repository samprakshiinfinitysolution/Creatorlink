"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import HowItWorksHero from "@/components/Public/HowItWorks/HowItWorksHero";
import HowItWorksDiscovery from "@/components/Public/HowItWorks/HowItWorksDiscovery";
import HowItWorksCreate from "@/components/Public/HowItWorks/HowItWorksCreate";
import HowItWorksConnection from "@/components/Public/HowItWorks/HowItWorksConnection";
import HowItWorksCreateContent from "@/components/Public/HowItWorks/HowItWorksCreateContent";
import HowItWorksMosaic from "@/components/Public/HowItWorks/HowItWorksMosaic";
import HowItWorksFinalCTA from "@/components/Public/HowItWorks/HowItWorksFinalCTA";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function HowItWorksSections() {
  const { sections } = usePageContent("how-it-works");

  return (
    <main className="min-h-screen bg-transparent text-foreground overflow-hidden">
      <Navbar />
      <HowItWorksHero data={sections.hero} />
      <HowItWorksDiscovery data={sections.discovery} />
      <HowItWorksCreate data={sections.create} />
      <HowItWorksConnection data={sections.connection} />
      <HowItWorksCreateContent data={sections.createContent} />
      <HowItWorksMosaic data={sections.mosaic} />
      <HowItWorksFinalCTA data={sections.finalCta} />
      <Footer />
    </main>
  );
}
