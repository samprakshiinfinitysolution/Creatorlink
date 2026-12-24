export const pricingTrustedBrandsData = {
  eyebrow: "ECOSYSTEM & NICHES",
  title: "Built for Brands and Creators to Work Together.",
  subtitle:
    "CreatorLink brings businesses and creative professionals together to build meaningful collaborations across diverse industries.",
  categories: [
    "Fashion & Beauty",
    "Lifestyle",
    "Food & Beverage",
    "Travel",
    "Technology",
    "Health & Wellness",
  ],
};

export const pricingFaqData = {
  eyebrow: "FREQUENTLY ASKED QUESTIONS",
  title: "Everything You Need to Know About Pricing.",
  items: [
    {
      id: 1,
      question: "Is there a free trial for brands?",
      answer:
        "Yes. Eligible brand plans include a 5-day free trial according to the plan and trial eligibility configured on CreatorLink. You can explore the platform before continuing with a paid subscription.",
    },
    {
      id: 2,
      question: "Do creators have to pay to join CreatorLink?",
      answer:
        "No compulsory paid subscription is required for creators to get started. Creators can join, build their profile and explore opportunities. Optional paid plans may be available if enabled.",
    },
    {
      id: 3,
      question: "How much does a brand subscription cost?",
      answer:
        "Brand subscription prices depend on the plan you select. The latest monthly and yearly prices are displayed on this page in Indian Rupees.",
    },
    {
      id: 4,
      question: "Can I switch my subscription plan?",
      answer:
        "Plan changes depend on the subscription options and billing rules available for your account. Check your account's subscription settings for available options.",
    },
    {
      id: 5,
      question: "Are creator collaboration payments included in the subscription?",
      answer:
        "Creator compensation is separate from the platform subscription unless the selected plan explicitly states otherwise. Brands and creators should agree on collaboration compensation and payment terms.",
    },
    {
      id: 6,
      question: "Are monthly and yearly plans available?",
      answer:
        "Available billing periods depend on the plans configured by CreatorLink. Where both options are available, you can compare the monthly and yearly prices.",
    },
    {
      id: 7,
      question: "Are optional creator plans available?",
      answer:
        "CreatorLink may offer optional paid features or plans when enabled. Creators can still get started without being forced into a paid subscription.",
    },
    {
      id: 8,
      question: "Does the free trial automatically charge me?",
      answer:
        "Trial billing, payment method requirements and renewal rules depend on the configured subscription process. Clearly display the actual terms before a user starts a trial. Do not claim no-card-required or automatic charging unless verified.",
    },
  ],
};

export const pricingGrowthCtaData = {
  eyebrow: "START TODAY",
  title: "Start Building Better Collaborations Today.",
  subtitle:
    "Whether you're a brand searching for creative talent or a creator ready to showcase your work, CreatorLink gives you a place to begin.",
  primaryCtaText: "Explore Brand Plans",
  primaryCtaLink: "#plans",
  secondaryCtaText: "Join as a Creator",
  secondaryCtaLink: "/signup?role=creator",
  tagline: "Flexible for brands. Accessible for creators. Built for collaboration.",
};

export const BASELINE_PRICING_SECTIONS = {
  trustedBrands: pricingTrustedBrandsData,
  faq: pricingFaqData,
  growthCta: pricingGrowthCtaData,
};

function mergeSection(defaults, raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const val = src[key];
    if (Array.isArray(defaults[key])) {
      out[key] = Array.isArray(val) && val.length > 0 ? val : defaults[key];
    } else if (val !== undefined && val !== null && val !== "") {
      out[key] = val;
    }
  }
  return out;
}

export function mapPricingSections(rawSections = {}) {
  const safe = rawSections && typeof rawSections === "object" ? rawSections : {};
  return {
    trustedBrands: mergeSection(pricingTrustedBrandsData, safe.trustedBrands),
    faq: mergeSection(pricingFaqData, safe.faq),
    growthCta: mergeSection(pricingGrowthCtaData, safe.growthCta),
  };
}
