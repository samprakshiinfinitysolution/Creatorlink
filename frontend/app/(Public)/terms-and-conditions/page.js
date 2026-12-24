"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import TermsConditionsContent from "@/components/Public/Terms/TermsConditionsContent";
import { mapTermsConditionsSections } from "@/components/Public/Terms/termsConditionsData";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function TermsConditionsPage() {
  const { sections } = usePageContent("terms-and-conditions");
  const mapped = mapTermsConditionsSections(sections || {});

  return (
    <main className="min-h-screen bg-transparent text-foreground">
      <Navbar />
      <TermsConditionsContent data={mapped.main} />
      <Footer />
    </main>
  );
}
