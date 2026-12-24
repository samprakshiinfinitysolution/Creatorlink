export const footerMainData = {
  brandName: "CREATORLINK",
  tagline:
    "The all-in-one collaboration platform uniting visionary creators with leading brands to connect, collaborate, and grow.",
  copyrightText: "© 2026 CreatorLink. All Rights Reserved.",
  managedByText: "Managed By",
  managedByName: "Samprakshi Infinity Solution",
  statusText: "All Systems Operational",
  locationsText: "Mumbai • Bengaluru • Delhi • Global",
  legalLinks: [
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms & Conditions", href: "/terms-and-conditions" },
    { label: "Help & Support", href: "/help-and-support" },
  ],
  socials: [
    { platform: "Instagram", url: "#" },
    { platform: "TikTok", url: "#" },
    { platform: "X", url: "#" },
    { platform: "LinkedIn", url: "#" },
  ],
  columns: [
    {
      title: "EXPLORE",
      links: [
        { label: "Find Creators", href: "/creators" },
        { label: "For Brands", href: "/brands" },
        { label: "How It Works", href: "/how-it-works" },
        { label: "Pricing Plans", href: "/pricing" },
        { label: "About CreatorLink", href: "/about" },
      ],
    },
    {
      title: "COLLABORATE",
      links: [
        { label: "Creator Onboarding", href: "/signup?role=creator" },
        { label: "Brand Campaigns", href: "/signup?role=brand" },
        { label: "Content Approval", href: "/how-it-works" },
        { label: "Secure Payments", href: "/pricing" },
        { label: "Creator Directory", href: "/creators" },
      ],
    },
    {
      title: "COMPANY",
      links: [
        { label: "About Us", href: "/about" },
        { label: "Brand Solutions", href: "/brands" },
        { label: "Pricing Overview", href: "/pricing" },
        { label: "Workflow Guide", href: "/how-it-works" },
        { label: "Contact Us", href: "/about" },
      ],
    },
    {
      title: "GET STARTED",
      links: [
        { label: "Sign Up as Creator", href: "/signup?role=creator" },
        { label: "Sign Up as Brand", href: "/signup?role=brand" },
        { label: "Member Login", href: "/login" },
        { label: "Explore Creators", href: "/creators" },
        { label: "Brand Partnerships", href: "/brands" },
      ],
    },
  ],
};

export const BASELINE_FOOTER_SECTIONS = {
  main: footerMainData,
};

export function mapFooterSections(rawSections = {}) {
  const rawMain = rawSections?.main || {};
  return {
    main: {
      ...footerMainData,
      ...rawMain,
      socials:
        Array.isArray(rawMain.socials) && rawMain.socials.length > 0
          ? rawMain.socials
          : footerMainData.socials,
      columns:
        Array.isArray(rawMain.columns) && rawMain.columns.length > 0
          ? rawMain.columns
          : footerMainData.columns,
      legalLinks:
        Array.isArray(rawMain.legalLinks) && rawMain.legalLinks.length > 0
          ? rawMain.legalLinks
          : footerMainData.legalLinks,
    },
  };
}
