"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import AboutHero from "@/components/Public/About/AboutHero";
import AboutPrinciples from "@/components/Public/About/AboutPrinciples";
import AboutSharedVision from "@/components/Public/About/AboutSharedVision";
import AboutImpact from "@/components/Public/About/AboutImpact";
import AboutHorizon from "@/components/Public/About/AboutHorizon";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function AboutSections() {
  const { sections } = usePageContent("about");

  return (
    <main className="min-h-screen bg-transparent text-foreground overflow-hidden">
      <Navbar />
      <AboutHero data={sections.hero} />
      <AboutPrinciples data={sections.principles} />
      <AboutSharedVision data={sections.sharedVision} />
      <AboutImpact data={sections.impact} />
      <AboutHorizon data={sections.horizon} />
      <Footer />
    </main>
  );
}
