"use client";

import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { getWebsiteContentPage } from "@/lib/cms/pagesConfig";
import AdminStudioShell from "@/components/admin/Common/AdminStudioShell";
import PageLivePreview from "@/components/admin/cms/previews/PageLivePreview";
import { mapHomeSections } from "@/components/Public/Home/homeData";
import { mapCreatorsSections } from "@/components/Public/Creators/creatorsData";
import { mapBrandsSections } from "@/components/Public/Brands/brandsData";
import { mapHowItWorksSections } from "@/components/Public/HowItWorks/howItWorksData";
import { mapPricingSections } from "@/components/Public/Pricing/pricingData";
import { mapAboutSections } from "@/components/Public/About/aboutData";
import { mapFooterSections } from "@/components/Public/Footer/footerData";
import { mapPrivacyPolicySections } from "@/components/Public/PrivacyPolicy/privacyPolicyData";
import { mapTermsConditionsSections } from "@/components/Public/Terms/termsConditionsData";
import { mapHelpSupportSections } from "@/components/Public/Support/helpSupportData";
import { mapBlogsSections } from "@/components/Public/Blogs/blogsData";

const MAP_PAGE_SECTIONS = {
  home: mapHomeSections,
  creators: mapCreatorsSections,
  brands: mapBrandsSections,
  "how-it-works": mapHowItWorksSections,
  pricing: mapPricingSections,
  about: mapAboutSections,
  footer: mapFooterSections,
  "privacy-policy": mapPrivacyPolicySections,
  "terms-and-conditions": mapTermsConditionsSections,
  "help-and-support": mapHelpSupportSections,
  blogs: mapBlogsSections,
};

import HomeHeroEditor from "@/components/admin/cms/editors/home/HomeHeroEditor";
import HomeCreatorShowcaseEditor from "@/components/admin/cms/editors/home/HomeCreatorShowcaseEditor";
import HomeCuratedCatalogEditor from "@/components/admin/cms/editors/home/HomeCuratedCatalogEditor";
import HomeMaisonProtocolEditor from "@/components/admin/cms/editors/home/HomeMaisonProtocolEditor";
import HomeEnterpriseLuxuryEditor from "@/components/admin/cms/editors/home/HomeEnterpriseLuxuryEditor";
import HomePlatformStatsEditor from "@/components/admin/cms/editors/home/HomePlatformStatsEditor";
import HomeTrustedBrandsEditor from "@/components/admin/cms/editors/home/HomeTrustedBrandsEditor";
import HomeSalonTestimonialsEditor from "@/components/admin/cms/editors/home/HomeSalonTestimonialsEditor";
import HomeProtocolArchitectureEditor from "@/components/admin/cms/editors/home/HomeProtocolArchitectureEditor";
import HomeCollaborationCtaEditor from "@/components/admin/cms/editors/home/HomeCollaborationCtaEditor";
import AboutHeroEditor from "@/components/admin/cms/editors/about/AboutHeroEditor";
import AboutPrinciplesEditor from "@/components/admin/cms/editors/about/AboutPrinciplesEditor";
import AboutSharedVisionEditor from "@/components/admin/cms/editors/about/AboutSharedVisionEditor";
import AboutImpactEditor from "@/components/admin/cms/editors/about/AboutImpactEditor";
import AboutHorizonEditor from "@/components/admin/cms/editors/about/AboutHorizonEditor";
import HowItWorksHeroEditor from "@/components/admin/cms/editors/how-it-works/HowItWorksHeroEditor";
import HowItWorksDiscoveryEditor from "@/components/admin/cms/editors/how-it-works/HowItWorksDiscoveryEditor";
import HowItWorksCreateEditor from "@/components/admin/cms/editors/how-it-works/HowItWorksCreateEditor";
import HowItWorksConnectionEditor from "@/components/admin/cms/editors/how-it-works/HowItWorksConnectionEditor";
import HowItWorksCreateContentEditor from "@/components/admin/cms/editors/how-it-works/HowItWorksCreateContentEditor";
import HowItWorksMosaicEditor from "@/components/admin/cms/editors/how-it-works/HowItWorksMosaicEditor";
import HowItWorksFinalCtaEditor from "@/components/admin/cms/editors/how-it-works/HowItWorksFinalCtaEditor";

const HOME_EDITORS = {
  hero: HomeHeroEditor,
  creatorShowcase: HomeCreatorShowcaseEditor,
  curatedCatalog: HomeCuratedCatalogEditor,
  maisonProtocol: HomeMaisonProtocolEditor,
  enterpriseLuxury: HomeEnterpriseLuxuryEditor,
  platformStats: HomePlatformStatsEditor,
  trustedBrands: HomeTrustedBrandsEditor,
  testimonials: HomeSalonTestimonialsEditor,
  protocolArchitecture: HomeProtocolArchitectureEditor,
  collaborationCta: HomeCollaborationCtaEditor,
};

const ABOUT_EDITORS = {
  hero: AboutHeroEditor,
  principles: AboutPrinciplesEditor,
  sharedVision: AboutSharedVisionEditor,
  impact: AboutImpactEditor,
  horizon: AboutHorizonEditor,
};

const HOW_IT_WORKS_EDITORS = {
  hero: HowItWorksHeroEditor,
  discovery: HowItWorksDiscoveryEditor,
  create: HowItWorksCreateEditor,
  connection: HowItWorksConnectionEditor,
  createContent: HowItWorksCreateContentEditor,
  mosaic: HowItWorksMosaicEditor,
  finalCta: HowItWorksFinalCtaEditor,
};

import CreatorsHeroEditor from "./editors/creators/CreatorsHeroEditor";
import CreatorsIdentityEditor from "./editors/creators/CreatorsIdentityEditor";
import CreatorsDiscoveryEditor from "./editors/creators/CreatorsDiscoveryEditor";
import CreatorsCollaborationEditor from "./editors/creators/CreatorsCollaborationEditor";
import CreatorsProductionEditor from "./editors/creators/CreatorsProductionEditor";
import CreatorsFinalCtaEditor from "./editors/creators/CreatorsFinalCtaEditor";
import BrandsHeroEditor from "./editors/brands/BrandsHeroEditor";
import BrandsCreatorDiscoveryEditor from "./editors/brands/BrandsCreatorDiscoveryEditor";
import BrandsInteractiveJourneyEditor from "./editors/brands/BrandsInteractiveJourneyEditor";
import BrandsFinalCtaEditor from "./editors/brands/BrandsFinalCtaEditor";
import PricingTrustedBrandsEditor from "./editors/pricing/PricingTrustedBrandsEditor";
import PricingFaqEditor from "./editors/pricing/PricingFaqEditor";
import PricingGrowthCtaEditor from "./editors/pricing/PricingGrowthCtaEditor";
import FooterEditor from "./editors/footer/FooterEditor";
import PrivacyPolicyEditor from "./editors/privacy-policy/PrivacyPolicyEditor";
import TermsConditionsEditor from "./editors/terms/TermsConditionsEditor";
import HelpSupportEditor from "./editors/support/HelpSupportEditor";
import BlogsHeroEditor from "./editors/blogs/BlogsHeroEditor";
import BlogsPostsEditor from "./editors/blogs/BlogsPostsEditor";

const CREATORS_EDITORS = {
  hero: CreatorsHeroEditor,
  identity: CreatorsIdentityEditor,
  discovery: CreatorsDiscoveryEditor,
  collaboration: CreatorsCollaborationEditor,
  production: CreatorsProductionEditor,
  finalCta: CreatorsFinalCtaEditor,
};

const BRANDS_EDITORS = {
  hero: BrandsHeroEditor,
  creatorDiscovery: BrandsCreatorDiscoveryEditor,
  interactiveJourney: BrandsInteractiveJourneyEditor,
  finalCta: BrandsFinalCtaEditor,
};

const PRICING_EDITORS = {
  trustedBrands: PricingTrustedBrandsEditor,
  faq: PricingFaqEditor,
  growthCta: PricingGrowthCtaEditor,
};

const FOOTER_EDITORS = {
  main: FooterEditor,
};

const LEGAL_SUPPORT_EDITORS = {
  "privacy-policy": PrivacyPolicyEditor,
  "terms-and-conditions": TermsConditionsEditor,
  "help-and-support": HelpSupportEditor,
};

const BLOGS_EDITORS = {
  hero: BlogsHeroEditor,
  posts: BlogsPostsEditor,
};

export default function WebsiteContentStudio({ slug }) {
  const pageConfig = getWebsiteContentPage(slug);
  const [title, setTitle] = useState(pageConfig.label);
  const [status, setStatus] = useState("draft");
  const [sections, setSections] = useState(pageConfig.baseline || {});
  const [activeSection, setActiveSection] = useState(pageConfig.sections[0]?.id || "");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [uploadingKey, setUploadingKey] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setMessage(null);
      setIsDirty(false);
      try {
        const res = await axiosInstance.get(`/admin/content/${pageConfig.slug}`);
        const doc = res?.data?.data;
        if (mounted && doc) {
          setTitle(doc.title || pageConfig.label);
          setStatus(doc.status || "draft");
          const mapper = MAP_PAGE_SECTIONS[pageConfig.slug];
          setSections(
            mapper
              ? mapper(doc.sections || {})
              : { ...pageConfig.baseline, ...(doc.sections || {}) }
          );
        }
      } catch {
        if (mounted) {
          setTitle(pageConfig.label);
          setStatus("draft");
          const mapper = MAP_PAGE_SECTIONS[pageConfig.slug];
          setSections(mapper ? mapper({}) : pageConfig.baseline || {});
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [pageConfig]);

  useEffect(() => {
    const onSelectSection = (e) => {
      if (e?.detail) setActiveSection(e.detail);
    };
    window.addEventListener("admin_select_section", onSelectSection);
    return () => window.removeEventListener("admin_select_section", onSelectSection);
  }, []);

  const handleFieldChange = (sectionId, field, value) => {
    setIsDirty(true);
    setSections((prev) => ({
      ...prev,
      [sectionId]: {
        ...(prev[sectionId] || {}),
        [field]: value,
      },
    }));
  };

  const handleImageUpload = async (sectionId, field, file) => {
    if (!file) return;
    const key = `${sectionId}.${field}`;
    setUploadingKey(key);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", formData);
      const url = res?.data?.data?.url || res?.data?.data?.secureUrl || res?.data?.url || res?.data?.secureUrl;
      if (url) {
        handleFieldChange(sectionId, field, url);
        setMessage({ type: "success", text: "Image uploaded successfully." });
      }
    } catch {
      setMessage({ type: "error", text: "Failed to upload image." });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async (targetStatus) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await axiosInstance.put(`/admin/content/${pageConfig.slug}`, {
        title,
        status: targetStatus,
        sections,
      });
      const saved = res?.data?.data;
      if (saved) {
        setStatus(saved.status);
        setIsDirty(false);
        setMessage({
          type: "success",
          text: targetStatus === "published" ? "Published live!" : "Draft saved.",
        });
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: err?.response?.data?.message || "Failed to save content.",
      });
    } finally {
      setSaving(false);
    }
  };

  const currentSectionData = sections[activeSection] || {};
  const currentSectionMeta = pageConfig.sections.find((s) => s.id === activeSection);
  const DedicatedHomeEditor =
    pageConfig.slug === "home"
      ? HOME_EDITORS[activeSection]
      : pageConfig.slug === "about"
        ? ABOUT_EDITORS[activeSection]
        : pageConfig.slug === "how-it-works"
          ? HOW_IT_WORKS_EDITORS[activeSection]
          : pageConfig.slug === "creators"
            ? CREATORS_EDITORS[activeSection]
            : pageConfig.slug === "brands"
              ? BRANDS_EDITORS[activeSection]
              : pageConfig.slug === "pricing"
                ? PRICING_EDITORS[activeSection]
                : pageConfig.slug === "footer"
                  ? FOOTER_EDITORS[activeSection]
                  : pageConfig.slug === "blogs"
                    ? BLOGS_EDITORS[activeSection]
                    : LEGAL_SUPPORT_EDITORS[pageConfig.slug] || null;

  const editorPanel = (
    <div className="bg-white dark:bg-surface border border-gray-200 dark:border-border-theme rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
      <div className="sticky top-0 z-20 bg-white dark:bg-surface py-2 -mt-2 border-b border-gray-100 dark:border-white/10">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-900 dark:text-white">
          {activeSection === "all"
            ? `Editing: Full Page (${pageConfig.sections.length} Sections)`
            : `Editing: ${currentSectionMeta?.label || activeSection}`}
        </h2>
      </div>

      {loading ? (
        <p className="text-xs text-gray-400 py-8">Loading section...</p>
      ) : activeSection === "all" ? (
        <div className="space-y-6">
          {pageConfig.sections.map((sec) => {
            const EditorMap =
              pageConfig.slug === "home"
                ? HOME_EDITORS
                : pageConfig.slug === "about"
                ? ABOUT_EDITORS
                : pageConfig.slug === "how-it-works"
                ? HOW_IT_WORKS_EDITORS
                : pageConfig.slug === "creators"
                ? CREATORS_EDITORS
                : pageConfig.slug === "brands"
                ? BRANDS_EDITORS
                : pageConfig.slug === "pricing"
                ? PRICING_EDITORS
                : pageConfig.slug === "blogs"
                ? BLOGS_EDITORS
                : pageConfig.slug === "footer"
                ? FOOTER_EDITORS
                : {};
            const SecEditor = EditorMap[sec.id] || LEGAL_SUPPORT_EDITORS[pageConfig.slug] || null;
            const secData = sections[sec.id] || {};
            return (
              <div key={sec.id} className="p-4 border border-gray-200 dark:border-border-theme rounded-xl space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#ff4f87]">
                  {sec.label}
                </h3>
                {SecEditor ? (
                  <SecEditor
                    data={secData}
                    onChange={(updatedSection) => {
                      setIsDirty(true);
                      setSections((prev) => ({ ...prev, [sec.id]: updatedSection }));
                    }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      ) : DedicatedHomeEditor ? (
        <DedicatedHomeEditor
          data={currentSectionData}
          onChange={(updatedSection) => {
            setIsDirty(true);
            setSections((prev) => ({ ...prev, [activeSection]: updatedSection }));
          }}
        />
      ) : (
        Object.entries(currentSectionData).map(([field, val]) => {
          const isImageField = field.toLowerCase().includes("image");
          const isLongText =
            field === "subtitle" || (typeof val === "string" && val.length > 70);

          return (
            <div key={field} className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-700 dark:text-foreground capitalize">
                {field}
              </label>

              {isImageField ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={val || ""}
                    onChange={(e) => handleFieldChange(activeSection, field, e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
                    placeholder="https://..."
                  />
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-white/10 text-xs font-semibold cursor-pointer hover:bg-gray-200">
                    <span>
                      {uploadingKey === `${activeSection}.${field}` ? "Uploading..." : "Upload Image"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleImageUpload(activeSection, field, e.target.files?.[0])
                      }
                    />
                  </label>
                  <p className="text-[11px] text-gray-400">
                    Recommended: 16:9 or 4:3 · Min 1200×675px (JPG/PNG/WebP)
                  </p>
                </div>
              ) : isLongText ? (
                <textarea
                  rows={3}
                  value={val || ""}
                  onChange={(e) => handleFieldChange(activeSection, field, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
                />
              ) : (
                <input
                  type="text"
                  value={val || ""}
                  onChange={(e) => handleFieldChange(activeSection, field, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
                />
              )}
            </div>
          );
        })
      )}
    </div>
  );

  const previewPanel = (
    <PageLivePreview
      pageSlug={pageConfig.slug}
      formData={sections}
      activeSection={activeSection}
      sectionLabel={currentSectionMeta?.label}
      onToggleFullPage={() =>
        setActiveSection((prev) =>
          prev === "all" ? pageConfig.sections[0]?.id || "hero" : "all"
        )
      }
    />
  );

  return (
    <AdminStudioShell
      title={`Website Content · ${pageConfig.label}`}
      subtitle={`Edit text, CTAs, and images for ${pageConfig.label} sections.`}
      status={status}
      isDirty={isDirty}
      saving={saving}
      loading={loading}
      onSaveDraft={() => handleSave("draft")}
      onPublish={() => handleSave("published")}
      editorPanel={editorPanel}
      previewPanel={previewPanel}
    >
      {message && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold ${message.type === "success"
            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
            : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
        >
          {message.text}
        </div>
      )}

      {/* Section Tabs */}
      <div className="bg-white dark:bg-surface border border-gray-200 dark:border-border-theme rounded-2xl p-2 flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setActiveSection("all")}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              activeSection === "all"
                ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                : "bg-gray-100/80 dark:bg-white/5 text-gray-700 dark:text-text-secondary hover:bg-gray-200/70"
            }`}
          >
            Full Page (All {pageConfig.sections.length})
          </button>
          {pageConfig.sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeSection === sec.id
                  ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                  : "bg-gray-100/80 dark:bg-white/5 text-gray-700 dark:text-text-secondary hover:bg-gray-200/70"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  activeSection === sec.id ? "bg-white dark:bg-gray-900" : "bg-[#ff4f87]"
                }`}
              />
              <span>{sec.label}</span>
            </button>
          ))}
        </div>

        <span className="hidden lg:inline-flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-full border border-gray-200 dark:border-border-theme text-xs font-semibold text-gray-600 dark:text-gray-300">
          <span className="w-1.5 h-1.5 rounded-full bg-[#ff4f87]" />
          <span>
            Active: {activeSection === "all" ? "All Sections" : currentSectionMeta?.label || activeSection}
          </span>
        </span>
      </div>
    </AdminStudioShell>
  );
}
