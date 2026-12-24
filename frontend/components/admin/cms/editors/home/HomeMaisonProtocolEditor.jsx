"use client";

import React from "react";

const DEFAULT_STEPS = [
  { number: "1", tag: "BRIEF", title: "Post Your Brief", description: "Share goals, deliverables, timeline & budget in one clear brief." },
  { number: "2", tag: "CREATOR", title: "Match Creators", description: "Discover & shortlist verified creators suited to your niche." },
  { number: "3", tag: "DEAL", title: "Lock the Deal", description: "Agree on scope, terms & transparent milestone pricing." },
  { number: "4", tag: "REVIEW", title: "Review Content", description: "Receive drafts & request quick revisions in one workspace." },
  { number: "5", tag: "APPROVE", title: "Approve Final Cut", description: "Sign off on final assets & greenlight content going live." },
  { number: "6", tag: "PAYOUT", title: "Release Payout", description: "Instant, secure escrow payout once deliverables are live." },
];

export default function HomeMaisonProtocolEditor({ data = {}, onChange }) {
  const steps = Array.isArray(data.steps) && data.steps.length > 0 ? data.steps : DEFAULT_STEPS;
  const update = (field, value) => onChange({ ...data, [field]: value });

  const updateStep = (idx, field, value) => {
    const next = [...steps];
    next[idx] = { ...(next[idx] || {}), [field]: value };
    update("steps", next);
  };

  const addStep = () =>
    update("steps", [
      ...steps,
      { number: String(steps.length + 1), tag: "STEP", title: "New Step", description: "Step description" },
    ]);

  const removeStep = (idx) => update("steps", steps.filter((_, i) => i !== idx));

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow || ""}
          onChange={(e) => update("eyebrow", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline</label>
        <input
          type="text"
          value={data.title || ""}
          onChange={(e) => update("title", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Subtitle</label>
        <textarea
          rows={3}
          value={data.subtitle || ""}
          onChange={(e) => update("subtitle", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-1 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">CTA Text</label>
          <input
            type="text"
            value={data.ctaText || ""}
            onChange={(e) => update("ctaText", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">CTA Link</label>
          <input
            type="text"
            value={data.ctaLink || "/how-it-works"}
            onChange={(e) => update("ctaLink", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-border-theme">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-gray-700 dark:text-foreground">
            Workflow Steps ({steps.length})
          </label>
          <button
            type="button"
            onClick={addStep}
            className="px-2.5 py-1 rounded-lg bg-[#ff4f87]/10 text-[#ff4f87] text-[11px] font-semibold cursor-pointer"
          >
            + Add Step
          </button>
        </div>

        {steps.map((step, idx) => (
          <div key={idx} className="p-3 rounded-xl border border-gray-200 dark:border-border-theme space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="grid grid-cols-1 gap-2 flex-1">
                <input
                  type="text"
                  placeholder="#"
                  value={step.number || ""}
                  onChange={(e) => updateStep(idx, "number", e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
                />
                <input
                  type="text"
                  placeholder="Tag"
                  value={step.tag || ""}
                  onChange={(e) => updateStep(idx, "tag", e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
                />
                <input
                  type="text"
                  placeholder="Title"
                  value={step.title || ""}
                  onChange={(e) => updateStep(idx, "title", e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
                />
              </div>
              <button
                type="button"
                onClick={() => removeStep(idx)}
                className="px-2 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs cursor-pointer"
              >
                ×
              </button>
            </div>
            <input
              type="text"
              placeholder="Description"
              value={step.description || ""}
              onChange={(e) => updateStep(idx, "description", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
