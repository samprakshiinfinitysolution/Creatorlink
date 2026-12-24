"use client";

import React from "react";
import Hero from "@/components/Public/Home/Hero";
import CreatorShowcase from "@/components/Public/Home/CreatorShowcase";
import CuratedCatalog from "@/components/Public/Home/CuratedCatalog";
import MaisonProtocol from "@/components/Public/Home/MaisonProtocol";
import EnterpriseLuxury from "@/components/Public/Home/EnterpriseLuxury";
import PlatformStats from "@/components/Public/Home/PlatformStats";
import TrustedBrands from "@/components/Public/Home/TrustedBrands";
import SalonTestimonials from "@/components/Public/Home/SalonTestimonials";
import ProtocolArchitecture from "@/components/Public/Home/ProtocolArchitecture";
import CollaborationCTA from "@/components/Public/Home/CollaborationCTA";

export default function HomeLivePreview({
  formData = {},
  activeSection = "hero",
  previewFilter = "active",
}) {
  const showAll = previewFilter === "full" || activeSection === "all";

  return (
    <div className="space-y-2">
      {(showAll || activeSection === "hero") && <Hero data={formData.hero} />}
      {(showAll || activeSection === "creatorShowcase") && (
        <CreatorShowcase data={formData.creatorShowcase} />
      )}
      {(showAll || activeSection === "curatedCatalog") && (
        <div className="bg-[#181922] text-white overflow-hidden">
          <CuratedCatalog data={formData.curatedCatalog} />
        </div>
      )}
      {(showAll || activeSection === "maisonProtocol") && (
        <div className="bg-[#1e3a8a] text-white overflow-x-hidden">
          <MaisonProtocol data={formData.maisonProtocol} />
        </div>
      )}
      {(showAll || activeSection === "enterpriseLuxury") && (
        <div className="bg-[#111118] text-white overflow-hidden">
          <EnterpriseLuxury data={formData.enterpriseLuxury} />
        </div>
      )}
      {(showAll || activeSection === "platformStats") && (
        <PlatformStats data={formData.platformStats} />
      )}
      {(showAll || activeSection === "trustedBrands") && (
        <div className="bg-[#1e3a8a] text-white overflow-hidden">
          <TrustedBrands data={formData.trustedBrands} />
        </div>
      )}
      {(showAll || activeSection === "testimonials") && (
        <SalonTestimonials data={formData.testimonials} />
      )}
      {(showAll || activeSection === "protocolArchitecture") && (
        <ProtocolArchitecture data={formData.protocolArchitecture} />
      )}
      {(showAll || activeSection === "collaborationCta") && (
        <CollaborationCTA data={formData.collaborationCta} />
      )}
    </div>
  );
}
