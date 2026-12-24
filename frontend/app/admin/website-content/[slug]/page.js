import React from "react";
import WebsiteContentStudio from "@/components/admin/cms/WebsiteContentStudio";

export default async function AdminWebsiteContentPage({ params }) {
  const { slug } = await params;
  return <WebsiteContentStudio slug={slug} />;
}
