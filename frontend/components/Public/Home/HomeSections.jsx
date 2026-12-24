"use client";

import React from "react";
import { usePageContent } from "@/lib/cms/usePageContent";
import Navbar from "@/components/Public/Navbar/Navbar";
import Hero from "@/components/Public/Home/Hero";
import CreatorShowcase from "@/components/Public/Home/CreatorShowcase";
import CreatorDiscovery from "@/components/Public/Home/CreatorDiscovery";
import CuratedCatalog from "@/components/Public/Home/CuratedCatalog";
import SpotlightCarousel from "@/components/Public/Home/SpotlightCarousel";
import MaisonProtocol from "@/components/Public/Home/MaisonProtocol";
import EnterpriseLuxury from "@/components/Public/Home/EnterpriseLuxury";
import PlatformStats from "@/components/Public/Home/PlatformStats";
import TrustedBrands from "@/components/Public/Home/TrustedBrands";
import SalonTestimonials from "@/components/Public/Home/SalonTestimonials";
import ProtocolArchitecture from "@/components/Public/Home/ProtocolArchitecture";
import CollaborationCTA from "@/components/Public/Home/CollaborationCTA";
import Footer from "@/components/Public/Footer/Footer";
import ThreeDotLoader from "@/components/common/Loader/ThreeDotLoader";
import ScrollReveal from "@/components/theme/ScrollReveal";

export default function HomeSections() {
  const { sections } = usePageContent("home");

  return (
    <main className="min-h-screen bg-transparent text-foreground">
      <ThreeDotLoader />
      <Navbar />
      <Hero data={sections.hero} />
      <CreatorShowcase data={sections.creatorShowcase} />
      <ScrollReveal direction="up"><CreatorDiscovery /></ScrollReveal>
      <CuratedCatalog data={sections.curatedCatalog} />
      <ScrollReveal direction="up"><SpotlightCarousel /></ScrollReveal>
      <ScrollReveal direction="up"><MaisonProtocol data={sections.maisonProtocol} /></ScrollReveal>
      <ScrollReveal direction="up"><EnterpriseLuxury data={sections.enterpriseLuxury} /></ScrollReveal>
      <ScrollReveal direction="up"><PlatformStats data={sections.platformStats} /></ScrollReveal>
      <ScrollReveal direction="up"><TrustedBrands data={sections.trustedBrands} /></ScrollReveal>
      <ScrollReveal direction="up"><SalonTestimonials data={sections.testimonials} /></ScrollReveal>
      <ScrollReveal direction="up"><ProtocolArchitecture data={sections.protocolArchitecture} /></ScrollReveal>
      <ScrollReveal direction="up"><CollaborationCTA data={sections.collaborationCta} /></ScrollReveal>
      <Footer />
    </main>
  );
}
