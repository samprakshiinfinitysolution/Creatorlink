"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import { footerMainData } from "./footerData";

const SOCIAL_ICONS = {
  Instagram: (
    <svg className="w-[18px] h-[18px] fill-current" viewBox="0 0 24 24">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  ),
  TikTok: (
    <svg className="w-[18px] h-[18px] fill-current" viewBox="0 0 24 24">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-5.2-1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V5.9a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 12.16a6.34 6.34 0 0 0 10.86 4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.02z" />
    </svg>
  ),
  X: (
    <svg className="w-[18px] h-[18px] fill-current" viewBox="0 0 24 24">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  LinkedIn: (
    <svg className="w-[18px] h-[18px] fill-current" viewBox="0 0 24 24">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  ),
};

export default function Footer({ data } = {}) {
  const [remoteData, setRemoteData] = useState(null);

  useEffect(() => {
    if (data) return;
    let mounted = true;
    axiosInstance
      .get("/content/footer")
      .then((res) => {
        const main = res?.data?.data?.sections?.main;
        if (mounted && main) setRemoteData(main);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [data]);

  const current = { ...footerMainData, ...(data || remoteData || {}) };
  const columns =
    Array.isArray(current.columns) && current.columns.length > 0
      ? current.columns
      : footerMainData.columns;
  const socials =
    Array.isArray(current.socials) && current.socials.length > 0
      ? current.socials
      : footerMainData.socials;
  const legalLinks =
    Array.isArray(current.legalLinks) && current.legalLinks.length > 0
      ? current.legalLinks
      : footerMainData.legalLinks;

  return (
    <footer className="w-full bg-[#0a0a0a] text-white pt-20 sm:pt-24 md:pt-28 pb-12 sm:pb-14 px-6 sm:px-10 lg:px-16 xl:px-20 border-t border-white/10 transition-colors duration-300">
      <div className="mx-auto max-w-[1440px]">
        {/* MAIN FOOTER GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 pb-16 sm:pb-20 md:pb-24 border-b border-white/10">
          {/* Left Column */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-8">
            <div>
              <Link
                href="/"
                className="group inline-flex items-center gap-1.5 font-serif text-2xl sm:text-[28px] font-medium text-white"
              >
                <span className="tracking-wide transition-[letter-spacing] duration-300 ease-out group-hover:tracking-[0.06em]">
                  {current.brandName}
                </span>
                <span className="text-secondary text-3xl leading-none">•</span>
              </Link>

              <p className="text-sm sm:text-[15px] text-white/60 font-sans max-w-xs mt-5 leading-relaxed">
                {current.tagline}
              </p>
            </div>

            {/* Social Icons Row */}
            <div className="flex items-center gap-3.5">
              {socials.map((soc, idx) => (
                <a
                  key={`${soc.platform}-${idx}`}
                  href={soc.url || "#"}
                  aria-label={soc.platform}
                  target={soc.url && soc.url !== "#" ? "_blank" : undefined}
                  rel={soc.url && soc.url !== "#" ? "noopener noreferrer" : undefined}
                  className="w-11 h-11 rounded-full bg-[#1f1f1f] text-white/80 hover:bg-secondary hover:text-black hover:scale-105 hover:shadow-[0_4px_16px_rgba(255,79,135,0.4)] transition-all duration-300 ease-out flex items-center justify-center shrink-0"
                >
                  {SOCIAL_ICONS[soc.platform] || SOCIAL_ICONS.Instagram}
                </a>
              ))}
            </div>
          </div>

          {/* Right Columns */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-10 sm:gap-8">
            {columns.map((col, colIdx) => (
              <div key={`${col.title}-${colIdx}`}>
                <h4 className="text-[11px] font-bold tracking-[0.2em] uppercase text-white mb-5 sm:mb-6 block">
                  {col.title}
                </h4>
                <ul className="space-y-3.5 sm:space-y-4">
                  {(Array.isArray(col.links) ? col.links : []).map((link, linkIdx) => (
                    <li key={`${link.label}-${linkIdx}`}>
                      <Link
                        href={link.href || "/"}
                        className="text-sm text-white/60 hover:text-white transition-colors duration-200 block font-sans"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* BOTTOM COPYRIGHT & SYSTEM STATUS BAR */}
        <div className="pt-9 sm:pt-10 flex flex-col sm:flex-row items-center justify-between gap-5 text-xs sm:text-[13px] text-white/60 font-sans">
          <p className="text-sm sm:text-[15px]">{current.copyrightText}</p>

          <div className="flex flex-wrap items-center justify-center gap-5 sm:gap-7">
            {legalLinks.map((item, idx) => (
              <Link
                key={`${item.label}-${idx}`}
                href={item.href || "/"}
                className="inline-flex items-center gap-2 text-sm sm:text-[15px] font-medium text-white hover:text-secondary transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0" />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-end">
            <span className="relative flex h-2.5 w-2.5 items-center justify-center shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
            </span>

            <span className="font-semibold text-white whitespace-nowrap">
              {current.statusText}
            </span>

            <span className="text-white/20 font-light select-none">|</span>

            <span className="text-white/60 whitespace-nowrap">
              {current.locationsText}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
