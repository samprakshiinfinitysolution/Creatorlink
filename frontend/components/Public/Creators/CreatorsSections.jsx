"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import CreatorsHero from "@/components/Public/Creators/CreatorsHero";
import CreatorIdentity from "@/components/Public/Creators/CreatorIdentity";
import CreatorDiscovery from "@/components/Public/Creators/CreatorDiscovery";
import CreatorCollaboration from "@/components/Public/Creators/CreatorCollaboration";
import CreatorProduction from "@/components/Public/Creators/CreatorProduction";
import CreatorFinalCTA from "@/components/Public/Creators/CreatorFinalCTA";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function CreatorsSections() {
  const { sections } = usePageContent("creators");

  return (
    <main className="min-h-screen bg-transparent text-foreground overflow-hidden">
      <Navbar />
      <CreatorsHero data={sections.hero} />
      <CreatorIdentity data={sections.identity} />
      <CreatorDiscovery data={sections.discovery} />
      <CreatorCollaboration data={sections.collaboration} />
      <CreatorProduction data={sections.production} />
      <CreatorFinalCTA data={sections.finalCta} />
      <Footer />
    </main>
  );
}
