export const helpSupportMainData = {
  eyebrow: "HELP & SUPPORT",
  title: "How Can We Help You?",
  subtitle:
    "Find answers about campaigns, creator bookings, Razorpay billing, credit buckets, and deliverable reviews.",
  searchPlaceholder: "Search help articles, FAQs, or topics...",
  categories: [
    {
      title: "Getting Started",
      description: "Account setup, profile verification, and onboarding for brands and creators.",
      link: "#faq-section",
    },
    {
      title: "Campaigns & Bookings",
      description: "Creating briefs, inviting creators, and managing collaboration milestones.",
      link: "#faq-section",
    },
    {
      title: "Payments & Billing",
      description: "Razorpay checkout, GST invoices, and creator payout timelines.",
      link: "#faq-section",
    },
    {
      title: "Credits & Subscriptions",
      description: "Understanding credit-bucket plans, renewals, and usage limits.",
      link: "#faq-section",
    },
    {
      title: "Deliverables & Reviews",
      description: "Submitting drafts, requesting revisions, and approving final content.",
      link: "#faq-section",
    },
    {
      title: "Account & Safety",
      description: "Password security, reporting issues, and community guidelines.",
      link: "#faq-section",
    },
  ],
  faqs: [
    {
      category: "Getting Started",
      question: "How do I sign up as a Brand or Creator on CreatorLink?",
      answer:
        "Click 'Get Started' in the navigation bar, choose whether you are joining as a Brand or a Creator, and complete your profile details. Creators can immediately add portfolio samples and niches.",
    },
    {
      category: "Campaigns & Bookings",
      question: "How do brands invite creators to a campaign?",
      answer:
        "Brands can browse the Creator Directory, filter by niche and style, and send a direct campaign brief with deliverables, timeline, and budget.",
    },
    {
      category: "Payments & Billing",
      question: "What payment methods are supported?",
      answer:
        "CreatorLink uses Razorpay for all brand payments and subscriptions, supporting UPI, credit/debit cards, netbanking, and wallets.",
    },
    {
      category: "Credits & Subscriptions",
      question: "How do credit-bucket subscriptions work?",
      answer:
        "Credit-bucket plans give brands a monthly or annual allocation of creator outreach and campaign credits. Unused credits and renewal rules depend on your selected tier on the Pricing page.",
    },
    {
      category: "Deliverables & Reviews",
      question: "How are content revisions handled?",
      answer:
        "Creators upload draft deliverables directly in the campaign workspace. Brands can approve the submission or request revisions based on the agreed brief.",
    },
    {
      category: "Account & Safety",
      question: "How can I report a suspicious account or payment issue?",
      answer:
        "Email our support team at support@creatorlink.in with your account email and campaign ID, and our team will investigate within 24 hours.",
    },
  ],
  contactCard: {
    title: "Still Need Help?",
    subtitle: "Our support team is ready to assist brands and creators with any questions.",
    email: "support@creatorlink.in",
    responseTime: "Usually responds within 24 hours",
    buttonText: "Contact Support",
    buttonLink: "mailto:support@creatorlink.in",
  },
};

export const BASELINE_HELP_SUPPORT_SECTIONS = {
  main: helpSupportMainData,
};

export function mapHelpSupportSections(rawSections = {}) {
  const rawMain = rawSections?.main || {};
  return {
    main: {
      ...helpSupportMainData,
      ...rawMain,
      categories:
        Array.isArray(rawMain.categories) && rawMain.categories.length > 0
          ? rawMain.categories
          : helpSupportMainData.categories,
      faqs:
        Array.isArray(rawMain.faqs) && rawMain.faqs.length > 0
          ? rawMain.faqs
          : helpSupportMainData.faqs,
      contactCard: {
        ...helpSupportMainData.contactCard,
        ...(rawMain.contactCard || {}),
      },
    },
  };
}
