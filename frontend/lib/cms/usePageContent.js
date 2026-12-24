"use client";

import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { getWebsiteContentPage } from "@/lib/cms/pagesConfig";

export function usePageContent(pageSlug) {
  const pageConfig = getWebsiteContentPage(pageSlug);
  const [sections, setSections] = useState(pageConfig.baseline || {});
  const [isFetched, setIsFetched] = useState(false);

  useEffect(() => {
    let mounted = true;
    const fetchContent = async () => {
      try {
        const res = await axiosInstance.get(`/content/${pageSlug}`, {
          params: { _t: Date.now() },
        });
        const rawSections = res?.data?.data?.sections;
        if (mounted && rawSections && typeof rawSections === "object") {
          const merged = { ...(pageConfig.baseline || {}) };
          Object.keys(rawSections).forEach((key) => {
            merged[key] = {
              ...(merged[key] || {}),
              ...(rawSections[key] || {}),
            };
          });
          setSections(merged);
        }
      } catch {
        // Keep baseline fallback if 404 or not published yet
      } finally {
        if (mounted) setIsFetched(true);
      }
    };
    fetchContent();
    return () => {
      mounted = false;
    };
  }, [pageSlug, pageConfig]);

  return { sections, isFetched };
}
