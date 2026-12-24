"use client";

import React from "react";
import TermsConditionsContent from "@/components/Public/Terms/TermsConditionsContent";

export default function TermsConditionsLivePreview({ formData = {} }) {
  return <TermsConditionsContent data={formData.main} />;
}
