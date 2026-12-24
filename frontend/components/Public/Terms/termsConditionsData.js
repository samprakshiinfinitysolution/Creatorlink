export const termsConditionsMainData = {
  eyebrow: "LEGAL AGREEMENT",
  title: "Terms & Conditions",
  subtitle:
    "The rules, rights, and responsibilities governing your use of CreatorLink for brand campaigns, creator collaborations, and payments.",
  lastUpdated: "December 23, 2026",
  effectiveDate: "January 1, 2026",
  sections: [
    {
      id: "acceptance-eligibility",
      heading: "1. Acceptance & Eligibility",
      content:
        "By accessing or using CreatorLink, you agree to be bound by these Terms & Conditions. You must be at least 18 years old and legally capable of entering into binding contracts.",
      bulletPoints: [
        "Brands and agencies represent that they are authorized to act on behalf of their organization.",
        "Creators represent that all portfolio metrics, samples, and identity details are accurate.",
      ],
    },
    {
      id: "account-responsibilities",
      heading: "2. Account Responsibilities",
      content:
        "You are responsible for maintaining the confidentiality of your login credentials and for all activities that occur under your CreatorLink account.",
      bulletPoints: [
        "Notify us immediately of any unauthorized access or security breach.",
        "Do not share, sell, or transfer your account to another person or entity.",
      ],
    },
    {
      id: "campaigns-bookings-deliverables",
      heading: "3. Campaigns, Bookings & Deliverables",
      content:
        "CreatorLink provides structured workflows for brands to publish briefs, book creators, and review deliverables.",
      bulletPoints: [
        "Both parties must agree on deliverables, timelines, and revision scopes before work begins.",
        "Creators must submit original work that meets the agreed campaign brief.",
        "Brands must review submitted deliverables promptly and provide clear, actionable feedback.",
      ],
    },
    {
      id: "payments-fees-credits",
      heading: "4. Payments, Fees & Credit Buckets",
      content:
        "Payments, platform fees, and credit-bucket subscriptions are processed securely via Razorpay in Indian Rupees (INR) unless otherwise specified.",
      bulletPoints: [
        "Credit-bucket subscriptions grant access to creator discovery, invites, and campaign tools according to the selected plan.",
        "Applicable GST and platform service fees are displayed transparently prior to checkout.",
        "Refunds and dispute resolutions are handled in accordance with our milestone and cancellation policies.",
      ],
    },
    {
      id: "content-ownership",
      heading: "5. Content Ownership & Usage Rights",
      content:
        "Unless explicitly agreed otherwise in a campaign brief, creators retain ownership of their original raw content until final deliverable approval and payment.",
      bulletPoints: [
        "Upon approval and payment, brands receive the agreed commercial usage license specified in the campaign brief.",
        "CreatorLink may display public portfolio items to showcase platform capabilities.",
      ],
    },
    {
      id: "prohibited-conduct",
      heading: "6. Prohibited Conduct",
      content:
        "Users must not misuse CreatorLink or engage in fraudulent, abusive, or unlawful behavior.",
      bulletPoints: [
        "No fake engagement, bots, or misrepresented audience metrics.",
        "No bypassing platform payment or milestone systems to avoid applicable fees.",
        "No harassment, hate speech, or infringement of third-party intellectual property.",
      ],
    },
    {
      id: "suspension-termination",
      heading: "7. Suspension & Termination",
      content:
        "CreatorLink reserves the right to suspend or terminate accounts that violate these Terms, engage in fraud, or harm the community.",
      bulletPoints: [
        "Active pending milestones will be reviewed fairly before account closure.",
        "You may close your account at any time by contacting support.",
      ],
    },
    {
      id: "liability-governing-law",
      heading: "8. Limitation of Liability & Governing Law",
      content:
        "CreatorLink is provided on an 'as-is' basis. To the maximum extent permitted by law, CreatorLink is not liable for indirect or consequential damages.",
      bulletPoints: [
        "These Terms are governed by the laws of India.",
        "Any disputes shall be subject to the exclusive jurisdiction of the courts in Bengaluru, Karnataka, India.",
      ],
    },
  ],
  contactBox: {
    heading: "Need Legal Clarification?",
    text: "If you have questions about these Terms & Conditions, please contact our legal team.",
    email: "legal@creatorlink.in",
  },
};

export const BASELINE_TERMS_CONDITIONS_SECTIONS = {
  main: termsConditionsMainData,
};

export function mapTermsConditionsSections(rawSections = {}) {
  const rawMain = rawSections?.main || {};
  return {
    main: {
      ...termsConditionsMainData,
      ...rawMain,
      sections:
        Array.isArray(rawMain.sections) && rawMain.sections.length > 0
          ? rawMain.sections
          : termsConditionsMainData.sections,
      contactBox: {
        ...termsConditionsMainData.contactBox,
        ...(rawMain.contactBox || {}),
      },
    },
  };
}
