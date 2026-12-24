export const aboutHeroData = {
  eyebrow: "ABOUT CREATORLINK",
  title: "Bringing Brands and Creators Together to Create More.",
  subtitle:
    "CreatorLink connects brands directly with verified creators—making discovery, briefs, and authentic partnerships effortless.",
  primaryCtaText: "EXPLORE CREATORS",
  secondaryCtaText: "FOR BRANDS",
  supportingLine: "One platform. Two sides. More opportunities to create together.",
  pillars: ["5-Day Brand Trial", "Free Creator Access", "100% Direct Collabs"],
  slides: [
    {
      id: 1,
      phase: "PHASE 01 · THE FOUNDATION",
      title: "Where We Started: The Creative Spark",
      subtitle:
        "Breaking down opaque agency barriers so genuine creators could be recognized directly.",
      image:
        "https://res.cloudinary.com/atr5osne/image/upload/v1792054714/creatorlink/public/editorial/se3wpecdot8jphnowzci.webp",
      badge: "Authentic Craft",
      stat: "0% Middleman Fees",
    },
    {
      id: 2,
      phase: "PHASE 02 · THE CONNECTION",
      title: "How We Evolved: The Direct Bridge",
      subtitle:
        "Building a transparent collaboration pipeline connecting brands and creators with mutual clarity.",
      image:
        "https://res.cloudinary.com/atr5osne/image/upload/v1792054740/creatorlink/public/editorial/hwajtuk9gwkhujb9glj8.webp",
      badge: "Direct Partnerships",
      stat: "Verified Briefs & Milestones",
    },
    {
      id: 3,
      phase: "PHASE 03 · THE EXPANSION",
      title: "Where We Are Heading: Scaled Impact",
      subtitle:
        "Nurturing a modern ecosystem where creator businesses scale and brands build lasting relationships.",
      image:
        "https://res.cloudinary.com/atr5osne/image/upload/v1792054730/creatorlink/public/editorial/kerribvpkxjoqrecd56w.webp",
      badge: "Ecosystem Growth",
      stat: "Built for Scale",
    },
  ],
};

export const aboutPrinciplesData = {
  eyebrow: "WHAT WE BELIEVE",
  title: "The Principles Behind Better Collaborations.",
  subtitle:
    "We believe meaningful creator-brand partnerships begin with trust, respect and clear communication. These principles guide the experience we want to build through CreatorLink.",
  principles: [
    {
      number: "01",
      title: "AUTHENTICITY",
      quote: '"Real creativity starts with being yourself."',
      description:
        "Creators have their own voice, perspective and relationship with their audience. We believe collaborations should respect that individuality and encourage authentic content.",
      icon: "✓",
    },
    {
      number: "02",
      title: "TRANSPARENCY",
      quote: '"Clear expectations create stronger partnerships."',
      description:
        "From campaign requirements to deliverables and compensation, both sides should understand what is expected before starting a collaboration.",
      icon: "✦",
    },
    {
      number: "03",
      title: "COLLABORATION",
      quote: '"Better work happens when people work together."',
      description:
        "Brands and creators bring different strengths to the table. Open communication and shared goals can turn creative ideas into meaningful work.",
      icon: "∞",
    },
    {
      number: "04",
      title: "GROWTH",
      quote: '"Every connection can open a new opportunity."',
      description:
        "We believe in building professional relationships that encourage creators and brands to learn, improve and explore future possibilities.",
      icon: "↗",
    },
  ],
};

export const aboutSharedVisionData = {
  eyebrow: "OUR VISION",
  title: "A Future Built on Creative Connections.",
  subtitle:
    "We envision a creator economy where discovering opportunities and building relationships feels accessible. A space where brands value creativity and creators showcase their work and connect with businesses.",
  quote: '"We want every good idea to find the right creative partner."',
  image:
    "https://res.cloudinary.com/atr5osne/image/upload/v1792054717/creatorlink/public/editorial/ir7hxl0x2guq9j4yoxto.webp",
};

export const aboutImpactData = {
  eyebrow: "BETTER TOGETHER",
  title: "Different Talents. Shared Possibilities.",
  subtitle:
    "Every creator brings a different perspective, and every brand has a different story. CreatorLink is designed to bring those differences together and create opportunities for people to work towards shared goals.",
  cards: [
    {
      id: "01",
      title: "Creative Expression",
      description:
        "Give creators space to showcase their unique ideas, skills and content style.",
      badge: "FOR CREATORS",
      icon: "✦",
    },
    {
      id: "02",
      title: "Brand Discovery",
      description:
        "Help businesses explore creative talent and discover potential collaboration partners.",
      badge: "FOR BRANDS",
      icon: "🔍",
    },
    {
      id: "03",
      title: "Meaningful Relationships",
      description:
        "Encourage clear conversations, shared expectations and professional connections.",
      badge: "FOR PARTNERSHIPS",
      icon: "🤝",
    },
  ],
};

export const aboutHorizonData = {
  eyebrow: "BE PART OF CREATORLINK",
  title: "Your Next Great Connection Starts Here.",
  subtitle:
    "Whether you're a creator ready to showcase your talent or a brand looking for fresh creative perspectives, CreatorLink is a place to start exploring new possibilities.",
  primaryCtaText: "Join CreatorLink",
  secondaryCtaText: "Explore How It Works",
  tagline: "Discover. Connect. Create. Grow.",
};

export const BASELINE_ABOUT_SECTIONS = {
  hero: aboutHeroData,
  principles: aboutPrinciplesData,
  sharedVision: aboutSharedVisionData,
  impact: aboutImpactData,
  horizon: aboutHorizonData,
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

export function mapAboutSections(rawSections = {}) {
  const safe = rawSections && typeof rawSections === "object" ? rawSections : {};
  return {
    hero: mergeSection(aboutHeroData, safe.hero),
    principles: mergeSection(aboutPrinciplesData, safe.principles),
    sharedVision: mergeSection(aboutSharedVisionData, safe.sharedVision),
    impact: mergeSection(aboutImpactData, safe.impact),
    horizon: mergeSection(aboutHorizonData, safe.horizon),
  };
}
