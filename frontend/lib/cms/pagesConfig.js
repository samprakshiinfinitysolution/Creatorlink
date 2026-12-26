import { BASELINE_CREATORS_SECTIONS } from "@/components/Public/Creators/creatorsData";
import { BASELINE_BRANDS_SECTIONS } from "@/components/Public/Brands/brandsData";
import { BASELINE_HOW_IT_WORKS_SECTIONS } from "@/components/Public/HowItWorks/howItWorksData";
import { BASELINE_PRICING_SECTIONS } from "@/components/Public/Pricing/pricingData";
import { BASELINE_ABOUT_SECTIONS } from "@/components/Public/About/aboutData";
import { BASELINE_FOOTER_SECTIONS } from "@/components/Public/Footer/footerData";
import { BASELINE_PRIVACY_POLICY_SECTIONS } from "@/components/Public/PrivacyPolicy/privacyPolicyData";
import { BASELINE_TERMS_CONDITIONS_SECTIONS } from "@/components/Public/Terms/termsConditionsData";
import { BASELINE_HELP_SUPPORT_SECTIONS } from "@/components/Public/Support/helpSupportData";
import { BASELINE_BLOGS_SECTIONS } from "@/components/Public/Blogs/blogsData";

export const WEBSITE_CONTENT_PAGES = [
  {
    slug: "home",
    label: "Home",
    href: "/admin/website-content/home",
    sections: [
      { id: "hero", label: "1. Hero" },
      { id: "creatorShowcase", label: "2. Creator Showcase" },
      { id: "curatedCatalog", label: "3. Curated Catalog" },
      { id: "maisonProtocol", label: "4. Workflow" },
      { id: "enterpriseLuxury", label: "5. Enterprise" },
      { id: "platformStats", label: "6. Platform Stats" },
      { id: "trustedBrands", label: "7. Trusted Brands" },
      { id: "testimonials", label: "8. Testimonials" },
      { id: "protocolArchitecture", label: "9. 4-Step Process" },
      { id: "collaborationCta", label: "10. CTA" },
    ],
    baseline: {
      hero: {
        eyebrow: "CREATORLINK",
        title: "Where Brands & Creators Make Culture.",
        subtitle: "Direct brand deals, verified creator portfolios, and escrow-protected payouts.",
        ctaText: "Get Started",
        ctaLink: "/signup",
      },
      curatedCatalog: {
        title: "Direct is a advantage. Launch campaigns in days, not weeks — with creators, clear briefs, and secure escrow.",
        ctaText: "Explore Curated Creators",
      },
      creatorShowcase: {
        titlePrefix: "Where Brands &",
        titleHighlight: "Creators",
        titleSuffix: "Build Powerful Collaborations.",
        primaryCtaText: "Find Creators",
        primaryCtaLink: "/creators",
        secondaryCtaText: "Explore Opportunities",
        secondaryCtaLink: "/brands",
      },
      maisonProtocol: {
        eyebrow: "COLLABORATION WORKFLOW",
        title: "From Campaign Brief to Final Delivery",
        subtitle: "Manage briefs, creator matching, deals, reviews, approvals, and secure payouts in one clear 6-step workflow.",
        ctaText: "Explore Workflow",
      },
      trustedBrands: {
        eyebrow: "TRUSTED BY LEADING BRANDS & AGENCIES",
      },
      enterpriseLuxury: {
        eyebrow: "FOR BRANDS & ENTERPRISES",
        title: "Brands, meet your creative advantage.",
        subtitle: "Eliminate weeks of messy agency emails. Discover creators, launch campaigns, review content, and manage collaborations in one place.",
        ctaText: "Launch Your Campaign",
      },
      platformStats: {
        stat1Value: "10K+",
        stat1Label: "VETTED CREATORS",
        stat2Value: "1.5K+",
        stat2Label: "ACTIVE CAMPAIGNS",
        stat3Value: "98%",
        stat3Label: "REPEAT COLLAB RATE",
        stat4Value: "₹5Cr+",
        stat4Label: "PAID TO CREATORS",
      },
      protocolArchitecture: {
        eyebrow: "HOW IT WORKS",
        title: "Simple, transparent collaboration in four steps.",
      },
      testimonials: {
        eyebrow: "TESTIMONIALS",
        title: "Trusted by Leading Brands & Creators",
      },
      collaborationCta: {
        eyebrow: "ONE PLATFORM. ENDLESS COLLABORATIONS.",
        title: "Your next great collaboration starts here.",
        subtitle: "Join thousands of forward-thinking brands and creators connecting, collaborating, and growing together on one powerful platform.",
      },
    },
  },
  {
    slug: "creators",
    label: "Creators",
    href: "/admin/website-content/creators",
    sections: [
      { id: "hero", label: "1. Hero" },
      { id: "identity", label: "2. Build Your Identity" },
      { id: "discovery", label: "3. Discovery" },
      { id: "collaboration", label: "4. Connect With Brands" },
      { id: "production", label: "5. Create Your Content" },
      { id: "finalCta", label: "6. Final CTA" },
    ],
    baseline: BASELINE_CREATORS_SECTIONS,
  },
  {
    slug: "brands",
    label: "Brands",
    href: "/admin/website-content/brands",
    sections: [
      { id: "hero", label: "1. Hero" },
      { id: "creatorDiscovery", label: "2. Creator Discovery" },
      { id: "interactiveJourney", label: "3. Interactive Journey" },
      { id: "finalCta", label: "4. Final CTA" },
    ],
    baseline: BASELINE_BRANDS_SECTIONS,
  },
  {
    slug: "how-it-works",
    label: "How It Works",
    href: "/admin/website-content/how-it-works",
    sections: [
      { id: "hero", label: "1. Hero" },
      { id: "discovery", label: "2. Discovery" },
      { id: "create", label: "3. Create" },
      { id: "connection", label: "4. Connection" },
      { id: "createContent", label: "5. Create Content" },
      { id: "mosaic", label: "6. Mosaic" },
      { id: "finalCta", label: "7. Final CTA" },
    ],
    baseline: BASELINE_HOW_IT_WORKS_SECTIONS,
  },
  {
    slug: "pricing",
    label: "Pricing",
    href: "/admin/website-content/pricing",
    sections: [
      { id: "trustedBrands", label: "1. Ecosystem & Niches" },
      { id: "faq", label: "2. FAQ" },
      { id: "growthCta", label: "3. Growth CTA" },
    ],
    baseline: BASELINE_PRICING_SECTIONS,
  },
  {
    slug: "about",
    label: "About",
    href: "/admin/website-content/about",
    sections: [
      { id: "hero", label: "1. Hero" },
      { id: "principles", label: "2. What We Believe" },
      { id: "sharedVision", label: "3. Our Vision" },
      { id: "impact", label: "4. Our Mission" },
      { id: "horizon", label: "5. Final CTA" },
    ],
    baseline: BASELINE_ABOUT_SECTIONS,
  },
  {
    slug: "footer",
    label: "Footer",
    href: "/admin/website-content/footer",
    sections: [{ id: "main", label: "1. Global Footer" }],
    baseline: BASELINE_FOOTER_SECTIONS,
  },
  {
    slug: "privacy-policy",
    label: "Privacy Policy",
    href: "/admin/website-content/privacy-policy",
    sections: [{ id: "main", label: "1. Privacy Policy" }],
    baseline: BASELINE_PRIVACY_POLICY_SECTIONS,
  },
  {
    slug: "terms-and-conditions",
    label: "Terms & Conditions",
    href: "/admin/website-content/terms-and-conditions",
    sections: [{ id: "main", label: "1. Terms & Conditions" }],
    baseline: BASELINE_TERMS_CONDITIONS_SECTIONS,
  },
  {
    slug: "help-and-support",
    label: "Help & Support",
    href: "/admin/website-content/help-and-support",
    sections: [{ id: "main", label: "1. Help & Support" }],
    baseline: BASELINE_HELP_SUPPORT_SECTIONS,
  },
  {
    slug: "blogs",
    label: "Blogs",
    href: "/admin/website-content/blogs",
    sections: [
      { id: "hero", label: "1. Blogs Hero" },
      { id: "posts", label: "2. Blog Cards" },
    ],
    baseline: BASELINE_BLOGS_SECTIONS,
  },
];

export function getWebsiteContentPage(slug) {
  return WEBSITE_CONTENT_PAGES.find((p) => p.slug === slug) || WEBSITE_CONTENT_PAGES[0];
}
