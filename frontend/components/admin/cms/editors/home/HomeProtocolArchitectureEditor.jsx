"use client";

import React from "react";

const DEFAULT_CARDS = [
  {
    id: "01",
    number: "01",
    title: "Discover & Match",
    description:
      "Brands find creators matching their category, audience, and campaign needs. Creators discover genuine paid brand opportunities.",
    tag: "Verified Matching",
  },
  {
    id: "02",
    number: "02",
    title: "Connect & Brief",
    description:
      "Share detailed campaign briefs, negotiate deliverables, agree on clear milestones, and communicate directly in real time.",
    tag: "Direct Briefing",
  },
  {
    id: "03",
    number: "03",
    title: "Create & Review",
    description:
      "Creators produce content according to the brief, submit drafts for brand review, and implement quick revisions seamlessly.",
    tag: "Fast Approvals",
  },
  {
    id: "04",
    number: "04",
    title: "Deliver & Earn",
    description:
      "Brands approve final deliverables, launch high-performing campaigns, and creators receive prompt, reliable payments.",
    tag: "Reliable Payments",
  },
];

export default function HomeProtocolArchitectureEditor({ data = {}, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });
  const cards = Array.isArray(data.cards) && data.cards.length > 0 ? data.cards : DEFAULT_CARDS;

  const updateCard = (idx, field, value) => {
    const next = cards.map((c, i) => (i === idx ? { ...c, [field]: value } : c));
    update("cards", next);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow ?? "HOW IT WORKS"}
          onChange={(e) => update("eyebrow", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline</label>
        <input
          type="text"
          value={data.title ?? "Simple, transparent collaboration in four steps."}
          onChange={(e) => update("title", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>

      <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-border-theme">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">
          Process Steps ({cards.length})
        </label>
        {cards.map((card, idx) => (
          <div key={card.id || idx} className="p-3 rounded-xl border border-gray-200 dark:border-border-theme space-y-2">
            <div className="grid grid-cols-1 gap-2">
              <input
                type="text"
                placeholder="Number (e.g. 01)"
                value={card.number ?? ""}
                onChange={(e) => updateCard(idx, "number", e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent font-semibold"
              />
              <input
                type="text"
                placeholder="Step Title"
                value={card.title ?? ""}
                onChange={(e) => updateCard(idx, "title", e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent font-medium"
              />
              <input
                type="text"
                placeholder="Bottom Tag"
                value={card.tag ?? ""}
                onChange={(e) => updateCard(idx, "tag", e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Description"
              value={card.description ?? ""}
              onChange={(e) => updateCard(idx, "description", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
