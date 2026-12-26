"use client";

import React, { useState } from "react";
import { Maximize2, Minimize2, ExternalLink, Monitor, Tablet, Smartphone } from "lucide-react";
import HomeLivePreview from "./HomeLivePreview";
import CreatorsLivePreview from "./CreatorsLivePreview";
import BrandsLivePreview from "./BrandsLivePreview";
import HowItWorksLivePreview from "./HowItWorksLivePreview";
import PricingLivePreview from "./PricingLivePreview";
import AboutLivePreview from "./AboutLivePreview";
import FooterLivePreview from "./FooterLivePreview";
import PrivacyPolicyLivePreview from "./PrivacyPolicyLivePreview";
import TermsConditionsLivePreview from "./TermsConditionsLivePreview";
import HelpSupportLivePreview from "./HelpSupportLivePreview";
import BlogsLivePreview from "./BlogsLivePreview";

const PREVIEW_COMPONENTS = {
  home: HomeLivePreview,
  creators: CreatorsLivePreview,
  brands: BrandsLivePreview,
  "how-it-works": HowItWorksLivePreview,
  pricing: PricingLivePreview,
  about: AboutLivePreview,
  footer: FooterLivePreview,
  "privacy-policy": PrivacyPolicyLivePreview,
  "terms-and-conditions": TermsConditionsLivePreview,
  "help-and-support": HelpSupportLivePreview,
  blogs: BlogsLivePreview,
};

export default function PageLivePreview({
  pageSlug,
  formData = {},
  activeSection,
  sectionLabel,
  onToggleFullPage,
}) {
  const [previewViewport, setPreviewViewport] = useState("desktop");
  const [previewFilter, setPreviewFilter] = useState("active");
  const [isMaximized, setIsMaximized] = useState(false);
  const showAll = previewFilter === "full";
  const ActivePreview = PREVIEW_COMPONENTS[pageSlug];
  const publicHref = pageSlug === "home" ? "/" : `/${pageSlug}`;

  return (
    <div
      className={
        isMaximized
          ? "fixed inset-0 z-50 bg-[#FFF5F8] dark:bg-[#111118] p-4 sm:p-6 flex flex-col overflow-hidden"
          : "bg-[#FFF5F8] dark:bg-[#111118] border border-gray-200 dark:border-border-theme rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col h-full overflow-hidden gap-2.5"
      }
    >
      <div className="sticky top-0 z-20 bg-[#FFF5F8] dark:bg-[#111118] flex flex-wrap items-center justify-between gap-2 border-b border-black/5 dark:border-white/10 pb-2 pt-0 shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-gray-900 dark:text-white">
            LIVE PREVIEW · {showAll ? "Full Page" : sectionLabel || activeSection}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center gap-0.5 rounded-full bg-black/5 dark:bg-white/10 p-0.5">
            {[
              { id: "desktop", label: "Desktop", Icon: Monitor },
              { id: "tablet", label: "Tablet", Icon: Tablet },
              { id: "mobile", label: "Mobile", Icon: Smartphone },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                title={label}
                onClick={() => setPreviewViewport(id)}
                className={`p-2 rounded-full cursor-pointer transition-colors ${
                  previewViewport === id
                    ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900 shadow-xs"
                    : "text-gray-600 hover:text-gray-900 dark:text-gray-400"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>
          <a
            href={publicHref}
            target="_blank"
            rel="noopener noreferrer"
            title="Open live page"
            className="p-1.5 rounded-lg hover:bg-black/5 text-gray-500 hover:text-gray-900"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => setIsMaximized((m) => !m)}
            title={isMaximized ? "Exit fullscreen" : "Fullscreen preview"}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-black/5 text-xs font-semibold text-gray-600 hover:text-gray-900 cursor-pointer"
          >
            {isMaximized ? (
              <>
                <Minimize2 className="w-4 h-4" />
                <span>Exit</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-4 h-4" />
                <span>Fullscreen</span>
              </>
            )}
          </button>
        </div>
      </div>

      {previewViewport === "mobile" && (
        <style>{`
          .cms-mobile-preview .grid {
            grid-template-columns: 1fr !important;
          }
          .cms-mobile-preview h1,
          .cms-mobile-preview h2 {
            font-size: 1.75rem !important;
            line-height: 1.2 !important;
            white-space: normal !important;
          }
        `}</style>
      )}

      <div
        className={`mx-auto flex-1 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-all duration-300 rounded-xl border border-black/5 dark:border-white/10 bg-white dark:bg-[#0d0e13] ${
          previewViewport === "mobile"
            ? "max-w-[390px] cms-mobile-preview"
            : previewViewport === "tablet"
            ? "max-w-[768px]"
            : "w-full"
        }`}
      >
        {ActivePreview ? (
          <ActivePreview
            formData={formData}
            activeSection={activeSection}
            previewFilter={showAll ? "full" : previewFilter}
          />
        ) : null}
      </div>
    </div>
  );
}
