"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";

const DEFAULT_CARDS = [
  {
    id: 1,
    brand: "boAt Audio",
    creator: "Ananya Verma",
    category: "Tech & Audio",
    deal: "₹45,000",
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 2,
    brand: "Nykaa Beauty",
    creator: "Riya Sharma",
    category: "Skincare & Glow",
    deal: "₹80,000",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 3,
    brand: "Mamaearth",
    creator: "Kabir Mehta",
    category: "Lifestyle Reel",
    deal: "₹35,000",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 4,
    brand: "Noise Fit",
    creator: "Priya Nair",
    category: "Smartwatch Launch",
    deal: "₹50,000",
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 5,
    brand: "Sugar Cosmetics",
    creator: "Meera Kapoor",
    category: "Festive Campaign",
    deal: "₹60,000",
    image: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 6,
    brand: "Lenskart",
    creator: "Aarav Joshi",
    category: "Eyewear Lookbook",
    deal: "₹40,000",
    image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 7,
    brand: "Minimalist",
    creator: "Sneha Rao",
    category: "Clinical Skincare",
    deal: "₹55,000",
    image: "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 8,
    brand: "Zomato Live",
    creator: "Rohan Das",
    category: "Food & Culture",
    deal: "₹70,000",
    image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 9,
    brand: "Plum Goodness",
    creator: "Tara Singh",
    category: "Clean Beauty",
    deal: "₹48,000",
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: 10,
    brand: "Nothing Tech",
    creator: "Devansh Shah",
    category: "Gadget Review",
    deal: "₹65,000",
    image: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=600&q=80",
  },
];

export default function HomeHeroEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const cards = Array.isArray(data.cards) && data.cards.length > 0 ? data.cards : DEFAULT_CARDS;
  const update = (field, value) => onChange({ ...data, [field]: value });

  const updateCard = (idx, field, value) => {
    const next = [...cards];
    next[idx] = { ...(next[idx] || {}), [field]: value };
    update("cards", next);
  };

  const addCard = () =>
    update("cards", [
      ...cards,
      { id: Date.now(), brand: "New Brand", creator: "Creator Name", category: "Category", deal: "₹25,000", image: "" },
    ]);

  const removeCard = (idx) => update("cards", cards.filter((_, i) => i !== idx));

  const handleCardImageUpload = async (idx, file) => {
    if (!file) return;
    setUploadingIdx(idx);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", fd);
      const url = res?.data?.data?.url || res?.data?.data?.secureUrl || res?.data?.url || res?.data?.secureUrl;
      if (url) updateCard(idx, "image", url);
    } catch (err) {
      setUploadError(
        err?.response?.status === 401
          ? "Session expired or unauthorized (401). Please re-login as Admin."
          : err?.response?.data?.message || "Image upload failed."
      );
    } finally {
      setUploadingIdx(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Scroll Hint</label>
        <input
          type="text"
          value={data.scrollHint || "SCROLL TO EXPLORE"}
          onChange={(e) => update("scrollHint", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>

      {uploadError && (
        <div className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
          {uploadError}
        </div>
      )}

      <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-border-theme">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">
            Floating Hero Cards ({cards.length})
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => update("cards", DEFAULT_CARDS)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-border-theme text-gray-600 dark:text-text-secondary text-[11px] font-semibold cursor-pointer hover:bg-gray-50"
            >
              Reset 10 Cards
            </button>
            <button
              type="button"
              onClick={addCard}
              className="px-2.5 py-1 rounded-lg bg-[#ff4f87]/10 text-[#ff4f87] text-[11px] font-semibold cursor-pointer"
            >
              + Add Card
            </button>
          </div>
        </div>

        {cards.map((card, idx) => (
          <div key={card.id || idx} className="p-3 rounded-xl border border-gray-200 dark:border-border-theme space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-1 gap-2">
              <input
                type="text"
                placeholder="Category"
                value={card.category || ""}
                onChange={(e) => updateCard(idx, "category", e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
              <input
                type="text"
                placeholder="Brand"
                value={card.brand || ""}
                onChange={(e) => updateCard(idx, "brand", e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
              <input
                type="text"
                placeholder="Creator"
                value={card.creator || ""}
                onChange={(e) => updateCard(idx, "creator", e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
              <input
                type="text"
                placeholder="Deal (₹)"
                value={card.deal || ""}
                onChange={(e) => updateCard(idx, "deal", e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Image URL"
                value={card.image || ""}
                onChange={(e) => updateCard(idx, "image", e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
              <label className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-white/10 text-xs font-semibold cursor-pointer">
                <span>{uploadingIdx === idx ? "Uploading..." : "Upload"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleCardImageUpload(idx, e.target.files?.[0])}
                />
              </label>
              <button
                type="button"
                onClick={() => removeCard(idx)}
                className="px-2 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
