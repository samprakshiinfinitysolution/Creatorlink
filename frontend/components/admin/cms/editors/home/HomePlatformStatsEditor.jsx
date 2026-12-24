"use client";

import React from "react";

export default function HomePlatformStatsEditor({ data = {}, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });

  const fields = [
    { valKey: "stat1Value", lblKey: "stat1Label", defVal: "10K+", defLbl: "VETTED CREATORS" },
    { valKey: "stat2Value", lblKey: "stat2Label", defVal: "1.5K+", defLbl: "ACTIVE CAMPAIGNS" },
    { valKey: "stat3Value", lblKey: "stat3Label", defVal: "98%", defLbl: "REPEAT COLLAB RATE" },
    { valKey: "stat4Value", lblKey: "stat4Label", defVal: "₹5Cr+", defLbl: "PAID TO CREATORS" },
  ];

  return (
    <div className="space-y-4">
      {fields.map((f, idx) => (
        <div key={f.valKey} className="grid grid-cols-1 sm:grid-cols-1 gap-3 p-3 rounded-xl border border-gray-200 dark:border-border-theme">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-gray-600 dark:text-text-secondary">
              Stat {idx + 1} Value
            </label>
            <input
              type="text"
              value={data[f.valKey] ?? f.defVal}
              onChange={(e) => update(f.valKey, e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-gray-600 dark:text-text-secondary">
              Stat {idx + 1} Label
            </label>
            <input
              type="text"
              value={data[f.lblKey] ?? f.defLbl}
              onChange={(e) => update(f.lblKey, e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
          </div>
        </div>
      ))}
    </div>
  );
}
