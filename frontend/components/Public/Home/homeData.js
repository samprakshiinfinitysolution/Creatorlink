export const heroData = {
  eyebrow: "CREATORLINK",
  title: "Where Brands & Creators Make Culture.",
  subtitle: "Direct brand deals, verified creator portfolios, and escrow-protected payouts.",
  ctaText: "Get Started",
  ctaLink: "/signup",
};

export const curatedCatalogData = {
  title:
    "Direct is a advantage. Launch campaigns in days, not weeks — with creators, clear briefs, and secure escrow.",
  ctaText: "Explore Curated Creators",
};

export const creatorShowcaseData = {
  eyebrow: "DIRECT COLLABORATIONS",
  title: "Built for the brief. Tuned for the creator.",
};

export const maisonProtocolData = {
  eyebrow: "COLLABORATION WORKFLOW",
  title: "From Campaign Brief to Final Delivery",
  subtitle:
    "Manage briefs, creator matching, deals, reviews, approvals, and secure payouts in one clear 6-step workflow.",
  ctaText: "Explore Workflow",
};

export const trustedBrandsData = {
  eyebrow: "TRUSTED BY LEADING BRANDS & AGENCIES",
};

export const testimonialsData = {
  eyebrow: "TESTIMONIALS",
  title: "Trusted by Leading Brands & Creators",
};

export const collaborationCtaData = {
  eyebrow: "ONE PLATFORM. ENDLESS COLLABORATIONS.",
  title: "Your next great collaboration starts here.",
  subtitle:
    "Join thousands of forward-thinking brands and creators connecting, collaborating, and growing together on one powerful platform.",
};

export const BASELINE_HOME_SECTIONS = {
  hero: heroData,
  curatedCatalog: curatedCatalogData,
  creatorShowcase: creatorShowcaseData,
  maisonProtocol: maisonProtocolData,
  trustedBrands: trustedBrandsData,
  testimonials: testimonialsData,
  collaborationCta: collaborationCtaData,
};

export function mapHomeSections(rawSections = {}) {
  const safe = rawSections && typeof rawSections === "object" ? rawSections : {};
  return {
    hero: { ...heroData, ...(safe.hero || {}) },
    curatedCatalog: { ...curatedCatalogData, ...(safe.curatedCatalog || {}) },
    creatorShowcase: { ...creatorShowcaseData, ...(safe.creatorShowcase || {}) },
    maisonProtocol: { ...maisonProtocolData, ...(safe.maisonProtocol || {}) },
    trustedBrands: { ...trustedBrandsData, ...(safe.trustedBrands || {}) },
    testimonials: { ...testimonialsData, ...(safe.testimonials || {}) },
    collaborationCta: { ...collaborationCtaData, ...(safe.collaborationCta || {}) },
  };
}
