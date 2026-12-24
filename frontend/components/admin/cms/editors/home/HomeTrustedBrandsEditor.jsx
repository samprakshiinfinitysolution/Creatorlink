"use client";

import React from "react";

const DEFAULT_BRANDS = ["BALMAIN", "JACQUEMUS", "GLOSSIER", "KITH", "BYREDO", "RIMOWA"];

export default function HomeTrustedBrandsEditor({ data = {}, onChange }) {
  const brands = Array.isArray(data.brands) && data.brands.length > 0 ? data.brands : DEFAULT_BRANDS;

  const updateBrand = (idx, value) => {
    const next = [...brands];
    next[idx] = value;
    onChange({ ...data, brands: next });
  };

  const addBrand = () => onChange({ ...data, brands: [...brands, "NEW BRAND"] });
  const removeBrand = (idx) => onChange({ ...data, brands: brands.filter((_, i) => i !== idx) });

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow || ""}
          onChange={(e) => onChange({ ...data, eyebrow: e.target.value })}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-gray-700 dark:text-foreground">
            Brands ({brands.length})
          </label>
          <button
            type="button"
            onClick={addBrand}
            className="px-2.5 py-1 rounded-lg bg-[#ff4f87]/10 text-[#ff4f87] text-[11px] font-semibold cursor-pointer"
          >
            + Add Brand
          </button>
        </div>

        <div className="space-y-2">
          {brands.map((brand, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={brand}
                onChange={(e) => updateBrand(idx, e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
              <button
                type="button"
                onClick={() => removeBrand(idx)}
                className="px-2.5 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-semibold cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
