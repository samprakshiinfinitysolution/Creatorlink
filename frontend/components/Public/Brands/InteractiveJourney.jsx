// "use client";

// import React, { useState, useEffect } from "react";
// import Image from "next/image";
// import ScrollReveal from "@/components/theme/ScrollReveal";

// const STAGES = [
//   {
//     id: "01",
//     label: "Create Your Brief",
//     stageBadge: "STAGE 01",
//     stageTitle: "Start With a Clear Campaign Idea.",
//   },
//   {
//     id: "02",
//     label: "Discover Creators",
//     stageBadge: "STAGE 02",
//     stageTitle: "Explore Creators That Fit Your Brand.",
//   },
//   {
//     id: "03",
//     label: "Connect With Creators",
//     stageBadge: "STAGE 03",
//     stageTitle: "Start a Conversation With the Right Creators.",
//   },
//   {
//     id: "04",
//     label: "Finalize the Details",
//     stageBadge: "STAGE 04",
//     stageTitle: "Make Sure Everyone Is on the Same Page.",
//   },
//   {
//     id: "05",
//     label: "Content Creation",
//     stageBadge: "STAGE 05",
//     stageTitle: "Let Creators Bring Your Campaign to Life.",
//   },
//   {
//     id: "06",
//     label: "Review Content",
//     stageBadge: "STAGE 06",
//     stageTitle: "Review the Work and Share Feedback.",
//   },
//   {
//     id: "07",
//     label: "Complete the Campaign",
//     stageBadge: "STAGE 07",
//     stageTitle: "Complete Your Campaign and Build Lasting Connections.",
//   },
// ];

// const DISCOVERY_CATEGORIES = [
//   {
//     title: "Fashion & Beauty",
//     desc: "Aesthetic styling, skincare, makeup and fashion routines.",
//     icon: "✦",
//     creatorName: "Aarohi Mehta",
//     creatorCategory: "Beauty • 98% Match",
//     image:
//       "https://res.cloudinary.com/atr5osne/image/upload/v1792054698/creatorlink/public/avatars/gye9m9prpdv81gc9ipkp.webp",
//   },
//   {
//     title: "Food & Lifestyle",
//     desc: "Culinary arts, morning rituals, home and living experiences.",
//     icon: "✦",
//     creatorName: "Maya Kapoor",
//     creatorCategory: "Lifestyle • 89% Match",
//     image:
//       "https://res.cloudinary.com/atr5osne/image/upload/v1792054710/creatorlink/public/avatars/ra9dirifievmiawd57yl.webp",
//   },
//   {
//     title: "Travel & Experiences",
//     desc: "Destination stories, hospitality, architecture and journeys.",
//     icon: "✦",
//     creatorName: "Riya Sharma",
//     creatorCategory: "Wellness • 92% Match",
//     image:
//       "https://res.cloudinary.com/atr5osne/image/upload/v1792054701/creatorlink/public/avatars/qooau1mzc4okikpsrqri.webp",
//   },
//   {
//     title: "Technology & Digital Content",
//     desc: "Tech storytelling, creative digital tools and reviews.",
//     icon: "✦",
//     creatorName: "Anaya Shah",
//     creatorCategory: "Design • 87% Match",
//     image:
//       "https://res.cloudinary.com/atr5osne/image/upload/v1792054706/creatorlink/public/avatars/qvmu4uqdqpexdchfnvys.webp",
//   },
// ];

// export default function InteractiveJourney() {
//   const [activeStageIndex, setActiveStageIndex] = useState(0);
//   const [isTransitioning, setIsTransitioning] = useState(false);
//   const [isDropdownOpen, setIsDropdownOpen] = useState(false);

//   // Handle stage change with smooth content transition
//   const changeStage = (newIndex) => {
//     if (newIndex === activeStageIndex) return;
//     setIsTransitioning(true);
//     setTimeout(() => {
//       setActiveStageIndex(newIndex);
//       setIsTransitioning(false);
//     }, 180);
//   };

//   // ONE CLICK = ONE STAGE FORWARD (01 -> 02 -> 03 -> 04 -> 05 -> 06 -> 07 -> 01)
//   const handleNextStage = () => {
//     const nextIndex = (activeStageIndex + 1) % STAGES.length;
//     changeStage(nextIndex);
//   };

//   const handleManualStageClick = (index) => {
//     changeStage(index);
//   };

//   const currentStage = STAGES[activeStageIndex];

//   return (
//     <section data-theme="light" className="relative overflow-hidden bg-transparent text-foreground pt-10 sm:pt-10 lg:pt-10 pb-10 sm:pb-10 lg:pb-10 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60 transition-colors duration-300">
//       {/* Background Soft Glow */}
//       <div className="pointer-events-none absolute right-1/4 top-1/3 -translate-y-1/2 h-[450px] w-[450px] rounded-full bg-secondary/[0.04] blur-[150px]" />

//       <div className="mx-auto max-w-none relative z-10">
//         <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">

//           {/* =========================================================
//               LEFT SIDE: EYEBROW, HEADING & 7-STAGE NAVIGATION
//           ========================================================= */}
//           <ScrollReveal direction="up" delay={0} className="lg:col-span-5 xl:col-span-4 text-left">
//             <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-secondary block mb-3 font-sans">
//               YOUR CAMPAIGN JOURNEY
//             </span>

//             <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-foreground leading-tight mb-4">
//               From Campaign Idea to Creator Collaboration.
//             </h2>

//             <p className="text-base text-text-secondary font-sans leading-relaxed mb-8">
//               Turn your marketing ideas into creator collaborations through a clear, simple journey. Discover creators, share your campaign requirements, connect with the right people and manage the work together.
//             </p>

//             {/* 7-Stage Dropdown Navigation */}
//             <div className="relative mb-6">
//               <button
//                 type="button"
//                 onClick={() => setIsDropdownOpen((prev) => !prev)}
//                 className="w-full text-left flex items-center justify-between py-2.5 px-3.5 rounded-xl min-h-[52px] bg-surface border border-secondary/40 shadow-sm text-foreground transition-all duration-300 cursor-pointer hover:border-secondary"
//               >
//                 <div className="flex items-center gap-3">
//                   <div className="w-7 h-7 rounded-full text-xs font-bold font-sans flex items-center justify-center bg-secondary text-white shadow-xs">
//                     {currentStage.id}
//                   </div>
//                   <span className="text-sm font-sans font-bold text-foreground">
//                     {currentStage.label}
//                   </span>
//                 </div>
//                 <svg
//                   className={`w-4 h-4 text-secondary transition-transform duration-200 ${isDropdownOpen ? "rotate-180" : ""}`}
//                   fill="none"
//                   viewBox="0 0 24 24"
//                   stroke="currentColor"
//                   strokeWidth={2}
//                 >
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
//                 </svg>
//               </button>

//               {isDropdownOpen && (
//                 <div className="mt-2 rounded-2xl bg-surface border border-border-theme shadow-xl p-1.5 space-y-1">
//                   {STAGES.map((stage, index) => {
//                     const isActive = activeStageIndex === index;
//                     return (
//                       <button
//                         key={stage.id}
//                         type="button"
//                         onClick={() => {
//                           handleManualStageClick(index);
//                           setIsDropdownOpen(false);
//                         }}
//                         className={`w-full text-left flex items-center justify-between py-2 px-3 rounded-xl transition-all duration-200 cursor-pointer ${isActive
//                           ? "bg-secondary/10 text-foreground"
//                           : "text-text-secondary hover:text-foreground hover:bg-surface-muted"
//                           }`}
//                       >
//                         <div className="flex items-center gap-3">
//                           <div
//                             className={`w-7 h-7 rounded-full text-xs font-bold font-sans flex items-center justify-center transition-all duration-200 ${isActive
//                               ? "bg-secondary text-white shadow-xs"
//                               : "bg-surface-muted text-text-secondary border border-border-theme"
//                               }`}
//                           >
//                             {stage.id}
//                           </div>
//                           <span className={`text-sm font-sans ${isActive ? "font-bold text-foreground" : "font-medium"}`}>
//                             {stage.label}
//                           </span>
//                         </div>
//                         {isActive && <span className="text-xs font-semibold text-secondary">→</span>}
//                       </button>
//                     );
//                   })}
//                 </div>
//               )}
//             </div>

//             {/* Step Progression Control Button */}
//             <div className="flex items-center gap-3 text-xs text-text-secondary font-sans">
//               <button
//                 type="button"
//                 onClick={handleNextStage}
//                 title="Next Stage"
//                 className="w-8 h-8 rounded-full bg-surface border border-border-theme hover:border-secondary hover:text-secondary text-foreground flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-xs"
//               >
//                 <span className="text-sm font-bold">→</span>
//               </button>
//               <span>Click to navigate through each collaboration step.</span>
//             </div>
//           </ScrollReveal>

//           {/* =========================================================
//               RIGHT SIDE: ENLARGED WORKSPACE CARD WITH 7 STAGE PANELS
//           ========================================================= */}
//           <ScrollReveal direction="left" delay={120} className="lg:col-span-7 xl:col-span-8">
//             <div className="bg-surface border border-border-theme rounded-3xl p-7 sm:p-10 lg:p-12 shadow-xl relative overflow-hidden transition-all duration-300 min-h-[440px]">

//               {/* TOP OF CARD: BADGE, DYNAMIC TITLE & STEP COUNTER */}
//               <div className="flex items-center justify-between pb-4 border-b border-border-theme/60">
//                 <div className="flex items-center gap-3">
//                   <span className="px-3 py-1 rounded-full bg-secondary/15 text-secondary text-[11px] font-bold tracking-wider uppercase font-sans">
//                     {currentStage.stageBadge}
//                   </span>
//                   <h3 className="text-lg sm:text-xl font-serif font-medium text-foreground">
//                     {currentStage.stageTitle}
//                   </h3>
//                 </div>
//                 <span className="text-xs font-semibold text-text-secondary font-sans">
//                   Step {activeStageIndex + 1} of 7
//                 </span>
//               </div>

//               {/* DYNAMIC STAGE CONTENT WITH FADE-SLIDE TRANSITION */}
//               <div
//                 className={`pt-6 transition-all duration-300 ${isTransitioning
//                   ? "opacity-0 translate-y-2"
//                   : "opacity-100 translate-y-0"
//                   }`}
//               >
//                 {/* STAGE 01: Create Your Brief */}
//                 {activeStageIndex === 0 && (
//                   <div className="text-left space-y-6">
//                     <p className="text-sm text-text-secondary font-sans leading-relaxed">
//                       Tell creators what your brand wants to promote and what you want to achieve. Share your campaign details, target audience, content requirements, budget and expected timeline.
//                     </p>

//                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           CAMPAIGN GOAL
//                         </span>
//                         <p className="text-sm font-bold text-foreground font-sans">
//                           What do you want to promote?
//                         </p>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Define product launch, brand awareness, or seasonal campaign goals.
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           CONTENT REQUIREMENTS
//                         </span>
//                         <p className="text-sm font-bold text-foreground font-sans">
//                           Deliverables &amp; Formats
//                         </p>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Reels, videos, photographs or other agreed deliverables.
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           CAMPAIGN TIMELINE
//                         </span>
//                         <p className="text-sm font-bold text-foreground font-sans">
//                           Expected Dates
//                         </p>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Share your expected start and completion dates.
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           CAMPAIGN BUDGET
//                         </span>
//                         <p className="text-sm font-bold text-foreground font-sans">
//                           Planned Compensation
//                         </p>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Set the budget you have planned for the collaboration.
//                         </p>
//                       </div>
//                     </div>
//                   </div>
//                 )}

//                 {/* STAGE 02: Discover Creators */}
//                 {activeStageIndex === 1 && (
//                   <div className="text-left space-y-6">
//                     <div>
//                       <h4 className="font-serif text-lg font-medium text-foreground mb-1">
//                         Explore Creative Talent.
//                       </h4>
//                       <p className="text-xs sm:text-sm text-text-secondary font-sans leading-relaxed">
//                         Discover creators across different niches and content styles. Explore creator profiles and understand their niche, content style, social presence and services.
//                       </p>
//                     </div>

//                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                       {DISCOVERY_CATEGORIES.map((item, idx) => (
//                         <div
//                           key={idx}
//                           className="p-4 rounded-2xl bg-surface-muted border border-border-theme/80 hover:border-secondary/40 transition-all text-left flex flex-col justify-between"
//                         >
//                           <div>
//                             <div className="flex items-center gap-2 mb-1.5">
//                               <span className="text-secondary text-xs">{item.icon}</span>
//                               <h5 className="text-sm font-bold text-foreground font-sans">
//                                 {item.title}
//                               </h5>
//                             </div>
//                             <p className="text-xs text-text-secondary font-sans leading-relaxed mb-3">
//                               {item.desc}
//                             </p>
//                           </div>
//                           {item.image && (
//                             <div className="pt-2.5 border-t border-border-theme/60 flex items-center gap-2">
//                               <Image
//                                 src={item.image}
//                                 alt={item.creatorName || item.title}
//                                 width={24}
//                                 height={24}
//                                 className="w-6 h-6 rounded-full object-cover border border-border-theme shrink-0"
//                               />
//                               <div className="min-w-0 flex items-center gap-1.5 text-[11px] font-sans">
//                                 <span className="font-semibold text-foreground truncate">
//                                   {item.creatorName}
//                                 </span>
//                                 <span className="text-secondary font-medium truncate">
//                                   • {item.creatorCategory}
//                                 </span>
//                               </div>
//                             </div>
//                           )}
//                         </div>
//                       ))}
//                     </div>
//                   </div>
//                 )}

//                 {/* STAGE 03: Connect With Creators */}
//                 {activeStageIndex === 2 && (
//                   <div className="text-left space-y-6">
//                     <div>
//                       <h4 className="font-serif text-lg font-medium text-foreground mb-1">
//                         Build the Right Connection.
//                       </h4>
//                       <p className="text-xs sm:text-sm text-text-secondary font-sans leading-relaxed">
//                         Start meaningful conversations and explore collaboration possibilities. Once you find creators you are interested in, reach out and share your campaign opportunity.
//                       </p>
//                     </div>

//                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Share campaign details.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Communicate your vision, timeline, and deliverables clearly.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Discuss creative ideas.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Listen to the creator&apos;s perspective on format and presentation.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Understand availability.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Ensure schedules and production dates align with your launch.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Explore collaboration interest.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Build partnerships where both brand and creator are invested.
//                           </p>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 )}

//                 {/* STAGE 04: Finalize the Details */}
//                 {activeStageIndex === 3 && (
//                   <div className="text-left space-y-6">
//                     <div>
//                       <h4 className="font-serif text-lg font-medium text-foreground mb-1">
//                         Clear Expectations. Smooth Collaboration.
//                       </h4>
//                       <p className="text-xs sm:text-sm text-text-secondary font-sans leading-relaxed">
//                         A shared understanding helps brands and creators work together effectively. Discuss and agree on the important details before the campaign begins.
//                       </p>
//                     </div>

//                     <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 text-center">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           ITEM 01
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Deliverables
//                         </h5>
//                         <p className="text-[11px] text-text-secondary font-sans mt-1">
//                           Agreed formats &amp; assets
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 text-center">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           ITEM 02
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Budget &amp; Compensation
//                         </h5>
//                         <p className="text-[11px] text-text-secondary font-sans mt-1">
//                           Transparent pricing
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 text-center">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           ITEM 03
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Timeline
//                         </h5>
//                         <p className="text-[11px] text-text-secondary font-sans mt-1">
//                           Agreed deadlines
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 text-center">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           ITEM 04
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Content Requirements
//                         </h5>
//                         <p className="text-[11px] text-text-secondary font-sans mt-1">
//                           Guidelines &amp; usage
//                         </p>
//                       </div>
//                     </div>
//                   </div>
//                 )}

//                 {/* STAGE 05: Content Creation */}
//                 {activeStageIndex === 4 && (
//                   <div className="text-left space-y-6">
//                     <div>
//                       <h4 className="font-serif text-lg font-medium text-foreground mb-1">
//                         Your Brief Becomes Creative Content.
//                       </h4>
//                       <p className="text-xs sm:text-sm text-text-secondary font-sans leading-relaxed">
//                         Give creators the direction they need while allowing their unique content style to shine. Their creativity and your brand&apos;s direction come together to create content for your campaign.
//                       </p>
//                     </div>

//                     <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           PHASE 01
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Concept Development
//                         </h5>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Aligning on aesthetic and key talking points.
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           PHASE 02
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Content Creation
//                         </h5>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Filming, shooting and authentic production.
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           PHASE 03
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Editing &amp; Refinement
//                         </h5>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Color grading, audio and pacing.
//                         </p>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60">
//                         <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1 font-sans">
//                           PHASE 04
//                         </span>
//                         <h5 className="font-sans font-bold text-sm text-foreground">
//                           Deliverable Submission
//                         </h5>
//                         <p className="text-xs text-text-secondary font-sans mt-1">
//                           Uploading ready deliverables for brand review.
//                         </p>
//                       </div>
//                     </div>
//                   </div>
//                 )}

//                 {/* STAGE 06: Review & Approval */}
//                 {activeStageIndex === 5 && (
//                   <div className="text-left space-y-6">
//                     <div>
//                       <h4 className="font-serif text-lg font-medium text-foreground mb-1">
//                         Review. Refine. Finalize.
//                       </h4>
//                       <p className="text-xs sm:text-sm text-text-secondary font-sans leading-relaxed">
//                         Work together to bring the campaign content to its final form. Review the submitted content against your campaign requirements, share clear feedback, and approve final deliverables.
//                       </p>
//                     </div>

//                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           1
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Review submitted content.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Inspect video drafts, photo sets and supporting captions.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           2
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Check agreed requirements.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Ensure brand tags, hashtags and core messaging are present.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           3
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Share feedback if needed.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Provide clear, actionable feedback directly to the creator.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           4
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Approve final deliverables.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Sign off on the finished content ready for publication.
//                           </p>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 )}

//                 {/* STAGE 07: Complete the Campaign */}
//                 {activeStageIndex === 6 && (
//                   <div className="text-left space-y-6">
//                     <div>
//                       <h4 className="font-serif text-lg font-medium text-foreground mb-1">
//                         One Campaign Can Start a Long-Term Partnership.
//                       </h4>
//                       <p className="text-xs sm:text-sm text-text-secondary font-sans leading-relaxed">
//                         Build relationships with creative partners who understand your brand. Once the agreed deliverables are completed, wrap up the collaboration and explore future opportunities together.
//                       </p>
//                     </div>

//                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Complete agreed deliverables.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             All content assets are archived and ready for your campaign.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Close the collaboration.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Conclude the collaboration according to pre-agreed terms.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Maintain creator relationships.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Keep in touch with creators whose content performed well.
//                           </p>
//                         </div>
//                       </div>

//                       <div className="p-4 rounded-2xl bg-surface-muted border border-border-theme/60 flex items-start gap-3">
//                         <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
//                           ✓
//                         </div>
//                         <div>
//                           <h5 className="font-sans font-bold text-sm text-foreground">
//                             Explore future campaigns.
//                           </h5>
//                           <p className="text-xs text-text-secondary font-sans mt-0.5">
//                             Re-engage trusted creators for upcoming product launches.
//                           </p>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 )}
//               </div>
//             </div>
//           </ScrollReveal>

//         </div>
//       </div>
//     </section>
//   );
// }







"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import ScrollReveal from "@/components/theme/ScrollReveal";

const STAGES = [
  {
    id: "01",
    badge: "STAGE 01 • STEP 1 OF 7",
    label: "Create Your Brief",
    title: "Start With a Clear Campaign Idea.",
    desc: "Share your campaign details, target audience, content requirements, budget and expected timeline.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792055989/creatorlink/public/editorial/xedvtbznkr5xa0ueowdf.webp",
    tags: ["Goal", "Deliverables", "Timeline", "Budget"],
  },
  {
    id: "02",
    badge: "STAGE 02 • STEP 2 OF 7",
    label: "Discover Creators",
    title: "Explore Creators That Fit Your Brand.",
    desc: "Browse profiles across Fashion, Lifestyle, Travel & Tech to match your niche and visual style.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054698/creatorlink/public/avatars/gye9m9prpdv81gc9ipkp.webp",
    tags: ["Fashion & Beauty", "Food & Lifestyle", "Travel", "Tech"],
  },
  {
    id: "03",
    badge: "STAGE 03 • STEP 3 OF 7",
    label: "Connect With Creators",
    title: "Start a Conversation With the Right Creators.",
    desc: "Reach out with your brief, discuss creative direction, check availability and align on interest.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054710/creatorlink/public/avatars/ra9dirifievmiawd57yl.webp",
    tags: ["Share Brief", "Creative Ideas", "Availability", "Alignment"],
  },
  {
    id: "04",
    badge: "STAGE 04 • STEP 4 OF 7",
    label: "Finalize the Details",
    title: "Make Sure Everyone Is on the Same Page.",
    desc: "Confirm agreed deliverables, transparent pricing, launch deadlines and content guidelines upfront.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054701/creatorlink/public/avatars/qooau1mzc4okikpsrqri.webp",
    tags: ["Deliverables", "Compensation", "Deadlines", "Usage Rights"],
  },
  {
    id: "05",
    badge: "STAGE 05 • STEP 5 OF 7",
    label: "Content Creation",
    title: "Let Creators Bring Your Campaign to Life.",
    desc: "From concept development and filming to editing and final upload — authentic content in their style.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054706/creatorlink/public/avatars/qvmu4uqdqpexdchfnvys.webp",
    tags: ["Concept", "Filming", "Editing", "Submission"],
  },
  {
    id: "06",
    badge: "STAGE 06 • STEP 6 OF 7",
    label: "Review Content",
    title: "Review the Work and Share Feedback.",
    desc: "Inspect submitted drafts against your brief, share clear actionable notes and approve final assets.",
    image:
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=80",
    tags: ["Draft Review", "Brand Check", "Feedback", "Approval"],
  },
  {
    id: "07",
    badge: "STAGE 07 • STEP 7 OF 7",
    label: "Complete the Campaign",
    title: "Build Lasting Creative Partnerships.",
    desc: "Wrap up completed deliverables smoothly, close agreed terms and re-engage top creators anytime.",
    image:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1000&q=80",
    tags: ["Asset Archive", "Wrap Up", "Relationships", "Next Launch"],
  },
];

import { brandsInteractiveJourneyData } from "./brandsData";

export default function InteractiveJourney({ data = brandsInteractiveJourneyData } = {}) {
  const current = { ...brandsInteractiveJourneyData, ...(data || {}) };
  const stages =
    Array.isArray(current.steps) && current.steps.length > 0
      ? current.steps
      : STAGES;
  const [activeIndex, setActiveIndex] = useState(0);
  const total = stages.length;

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 4000);
    return () => clearInterval(timer);
  }, [total]);

  const prevIndex = (activeIndex - 1 + total) % total;
  const nextIndex = (activeIndex + 1) % total;

  const handlePrev = () => setActiveIndex(prevIndex);
  const handleNext = () => setActiveIndex(nextIndex);

  // Calculate shortest circular offset (-1 = left, 0 = center, +1 = right)
  const getRelativePosition = (idx) => {
    if (idx === activeIndex) return 0;
    if (idx === prevIndex) return -1;
    if (idx === nextIndex) return 1;
    return null;
  };

  return (
    <section
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60 transition-colors duration-300"
    >
      {/* Ambient Glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[460px] w-[620px] rounded-full bg-secondary/[0.06] blur-[150px]" />

      <div className="mx-auto max-w-[1440px] relative z-10">
        {/* =========================================================
            1. CENTERED EDITORIAL HEADER
        ========================================================= */}
        <ScrollReveal
          direction="up"
          delay={0}
          className="text-center max-w-none mx-auto mb-10 sm:mb-14"
        >
          <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans inline-flex items-center gap-1.5 mb-3">
            <span>✦</span>
            <span>{current.eyebrow}</span>
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[40px] xl:text-5xl font-serif font-medium tracking-tight text-foreground leading-[1.15] mb-3.5 xl:whitespace-nowrap">
            {current.title}
          </h2>
          <p className="text-sm sm:text-base text-text-secondary font-sans leading-relaxed max-w-none mx-auto xl:whitespace-nowrap">
            {current.subtitle}
          </p>
        </ScrollReveal>

        {/* =========================================================
            2. 3D CENTER-FOCUS COVERFLOW CAROUSEL
        ========================================================= */}
        <div
          className="relative w-full h-[330px] sm:h-[360px] lg:h-[390px] flex items-center justify-center"
          style={{ perspective: "1200px" }}
        >
          {stages.map((stage, idx) => {
            const pos = getRelativePosition(idx);
            if (pos === null) return null;

            const isCenter = pos === 0;
            const isLeft = pos === -1;
            const isRight = pos === 1;

            return (
              <motion.div
                key={stage.id}
                initial={false}
                animate={{
                  x: isCenter ? "0%" : isLeft ? "-62%" : "62%",
                  scale: isCenter ? 1 : 0.82,
                  rotateY: isCenter ? 0 : isLeft ? 14 : -14,
                  opacity: isCenter ? 1 : 0.5,
                  zIndex: isCenter ? 20 : 10,
                }}
                transition={{
                  type: "spring",
                  stiffness: 220,
                  damping: 26,
                  mass: 0.9,
                }}
                onClick={() => {
                  if (isLeft) handlePrev();
                  if (isRight) handleNext();
                }}
                className={`absolute w-full max-w-[320px] sm:max-w-[460px] lg:max-w-[600px] h-[310px] sm:h-[340px] lg:h-[365px] rounded-[24px] overflow-hidden bg-slate-900 shadow-2xl border border-white/15 select-none ${
                  isCenter
                    ? "cursor-default"
                    : "hidden md:block cursor-pointer hover:opacity-75 transition-opacity"
                }`}
                style={{ transformStyle: "preserve-3d" }}
              >
                {/* Background Image */}
                <img
                  src={stage.image || "https://res.cloudinary.com/atr5osne/image/upload/v1792055989/creatorlink/public/editorial/xedvtbznkr5xa0ueowdf.webp"}
                  alt={stage.label}
                  className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700"
                />

                {/* Smooth Dark Editorial Gradient Overlay */}
                <div
                  className={`absolute inset-0 transition-opacity duration-300 ${
                    isCenter
                      ? "bg-gradient-to-t from-black/85 via-black/35 to-black/15"
                      : "bg-black/45"
                  }`}
                />

                {/* Top Badge */}
                <div className="absolute top-4 left-4 sm:top-6 sm:left-6 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/25 text-[10px] font-bold tracking-[0.14em] uppercase text-white shadow-xs">
                    <span className="text-secondary">✦</span>
                    <span>{stage.badge}</span>
                  </span>
                </div>

                {/* Bottom Content Overlay */}
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 lg:p-8 z-10 text-left text-white">
                  <h3 className="text-xl sm:text-2xl lg:text-[28px] font-serif font-medium tracking-tight leading-snug mb-1.5">
                    {stage.id} · {stage.label}
                  </h3>

                  {isCenter && (
                    <>
                      <p className="text-xs sm:text-sm text-white/85 font-sans leading-relaxed max-w-xl mb-4">
                        {stage.desc}
                      </p>

                      {/* Crisp Mini Pills */}
                      <div className="flex flex-wrap items-center gap-2">
                        {stage.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] sm:text-[11px] font-medium text-white/95 font-sans"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            );
          })}

          {/* Left Navigation Arrow */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous stage"
            className="absolute left-2 sm:left-4 lg:left-10 xl:left-16 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 backdrop-blur-md border border-border-theme text-foreground hover:border-secondary hover:text-secondary shadow-lg flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>

          {/* Right Navigation Arrow */}
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next stage"
            className="absolute right-2 sm:right-4 lg:right-10 xl:right-16 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 backdrop-blur-md border border-border-theme text-foreground hover:border-secondary hover:text-secondary shadow-lg flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>

        {/* =========================================================
            3. BOTTOM PAGINATION DOTS
        ========================================================= */}
        <div className="flex items-center justify-center gap-2 mt-7 sm:mt-9">
          {stages.map((stage, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Go to stage ${stage.id}: ${stage.label}`}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  isActive
                    ? "w-8 bg-secondary shadow-xs"
                    : "w-2 bg-secondary/25 hover:bg-secondary/50"
                }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}