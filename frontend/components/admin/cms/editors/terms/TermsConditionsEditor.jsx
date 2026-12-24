"use client";

import React from "react";
import PrivacyPolicyEditor from "@/components/admin/cms/editors/privacy-policy/PrivacyPolicyEditor";

export default function TermsConditionsEditor({ data = {}, onChange }) {
  return <PrivacyPolicyEditor data={data} onChange={onChange} />;
}
