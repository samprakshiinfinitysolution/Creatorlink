"use client";

import React from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import PrivacyPolicyContent from "@/components/Public/PrivacyPolicy/PrivacyPolicyContent";
import { mapPrivacyPolicySections } from "@/components/Public/PrivacyPolicy/privacyPolicyData";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function PrivacyPolicyPage() {
  const { sections } = usePageContent("privacy-policy");
  const mapped = mapPrivacyPolicySections(sections || {});

  return (
    <main className="min-h-screen bg-transparent text-foreground">
      <Navbar />
      <PrivacyPolicyContent data={mapped.main} />
      <Footer />
    </main>
  );
}
