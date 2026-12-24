"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import HelpSupportContent from "@/components/Public/Support/HelpSupportContent";
import { mapHelpSupportSections } from "@/components/Public/Support/helpSupportData";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function HelpSupportPage() {
  const { sections } = usePageContent("help-and-support");
  const mapped = mapHelpSupportSections(sections || {});

  return (
    <main className="min-h-screen bg-transparent text-foreground">
      <Navbar />
      <HelpSupportContent data={mapped.main} />
      <Footer />
    </main>
  );
}
