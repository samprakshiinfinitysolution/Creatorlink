"use client";

import React from "react";
import Footer from "@/components/Public/Footer/Footer";

export default function FooterLivePreview({ formData = {} }) {
  return (
    <div className="rounded-xl overflow-hidden">
      <Footer data={formData.main} />
    </div>
  );
}
