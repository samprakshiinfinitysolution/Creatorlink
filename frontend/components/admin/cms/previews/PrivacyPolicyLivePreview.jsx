"use client";

import React from "react";
import PrivacyPolicyContent from "@/components/Public/PrivacyPolicy/PrivacyPolicyContent";

export default function PrivacyPolicyLivePreview({ formData = {} }) {
  return <PrivacyPolicyContent data={formData.main} />;
}
