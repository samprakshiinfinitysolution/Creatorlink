export const privacyPolicyMainData = {
  eyebrow: "LEGAL & PRIVACY",
  title: "Privacy Policy",
  subtitle:
    "How CreatorLink collects, uses, protects, and manages your personal and campaign data across our platform.",
  lastUpdated: "December 23, 2026",
  effectiveDate: "January 1, 2026",
  sections: [
    {
      id: "information-we-collect",
      heading: "1. Information We Collect",
      content:
        "We collect information you provide directly when creating a CreatorLink account, completing your creator or brand profile, submitting campaign briefs, or communicating on the platform.",
      bulletPoints: [
        "Account & profile details: name, email address, phone number, brand or creator handle, bio, and portfolio media.",
        "Campaign & booking records: campaign briefs, deliverables, milestone agreements, messages, and submission history.",
        "Billing & payout details: GST/tax identifiers, billing addresses, and payment transaction references.",
        "Technical & usage data: IP address, browser type, device identifiers, and session analytics.",
      ],
    },
    {
      id: "how-we-use-data",
      heading: "2. How We Use Your Data",
      content:
        "Your information enables us to operate CreatorLink, match brands with verified creators, facilitate secure campaign workflows, and improve platform reliability.",
      bulletPoints: [
        "Create and manage your CreatorLink account, subscriptions, and credit buckets.",
        "Facilitate creator discovery, campaign invitations, deliverable reviews, and approvals.",
        "Process payments, invoices, and creator payouts securely.",
        "Send essential service notifications, security alerts, and product updates.",
      ],
    },
    {
      id: "payments-razorpay",
      heading: "3. Payments & Razorpay Processing",
      content:
        "All financial transactions, brand campaign funding, and credit-bucket subscriptions on CreatorLink are processed through Razorpay and PCI-DSS compliant payment gateways.",
      bulletPoints: [
        "CreatorLink does not store your raw credit/debit card numbers, CVV, or UPI PINs on our servers.",
        "Razorpay processes payment instruments under its own privacy and security standards.",
        "We retain transaction IDs, order receipts, and GST invoice metadata for accounting and compliance.",
      ],
    },
    {
      id: "data-sharing",
      heading: "4. Data Sharing & Disclosure",
      content:
        "We never sell your personal data. We share information only as necessary to deliver CreatorLink services or comply with legal obligations.",
      bulletPoints: [
        "Public/platform visibility: Creator portfolios and brand campaign briefs are visible to relevant platform users.",
        "Service providers: trusted cloud hosting, media storage (Cloudinary), email delivery, and payment partners (Razorpay).",
        "Legal compliance: when required by applicable Indian law, court order, or regulatory authority.",
      ],
    },
    {
      id: "cookies-analytics",
      heading: "5. Cookies & Analytics",
      content:
        "CreatorLink uses essential cookies for authentication and session security, alongside privacy-conscious analytics to understand feature usage and improve performance.",
      bulletPoints: [
        "Authentication cookies keep you signed in securely across sessions.",
        "Preference cookies remember theme settings (light/dark mode) and workspace state.",
        "You can manage or clear cookies through your browser settings at any time.",
      ],
    },
    {
      id: "data-retention-rights",
      heading: "6. Data Retention & Your Rights",
      content:
        "We retain your account and campaign records for as long as your account is active or as required by tax and legal regulations.",
      bulletPoints: [
        "Access & correction: update your profile, portfolio, and account details anytime from your dashboard.",
        "Deletion request: request account deletion by contacting our privacy team; certain financial records may be retained as required by law.",
        "Opt-out: unsubscribe from non-essential marketing emails using the link in any message.",
      ],
    },
  ],
  contactBox: {
    heading: "Questions About Your Privacy?",
    text: "If you have questions about this Privacy Policy or wish to exercise your data rights, reach out to our team.",
    email: "privacy@creatorlink.in",
  },
};

export const BASELINE_PRIVACY_POLICY_SECTIONS = {
  main: privacyPolicyMainData,
};

export function mapPrivacyPolicySections(rawSections = {}) {
  const rawMain = rawSections?.main || {};
  return {
    main: {
      ...privacyPolicyMainData,
      ...rawMain,
      sections:
        Array.isArray(rawMain.sections) && rawMain.sections.length > 0
          ? rawMain.sections
          : privacyPolicyMainData.sections,
      contactBox: {
        ...privacyPolicyMainData.contactBox,
        ...(rawMain.contactBox || {}),
      },
    },
  };
}
