"use client";

import React from "react";
import HelpSupportContent from "@/components/Public/Support/HelpSupportContent";

export default function HelpSupportLivePreview({ formData = {} }) {
  return <HelpSupportContent data={formData.main} />;
}
