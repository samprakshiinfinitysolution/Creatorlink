"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import AuthRouteGuard from "@/components/auth/AuthRouteGuard";
import axiosInstance from "@/lib/axios";

const EXEMPT_CREATOR_PATHS = [
  "/creator/onboarding",
  "/creator/subscription/plans",
  "/creator/subscription",
  "/creator/profile",
  "/creator/settings",
];

function CreatorMembershipGate({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [verifiedPathname, setVerifiedPathname] = useState(null);
  const [verificationError, setVerificationError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const isExempt = EXEMPT_CREATOR_PATHS.some(
    (p) => pathname === p || pathname?.startsWith(`${p}/`)
  );

  useEffect(() => {
    if (isExempt) {
      setVerificationError(null);
      return;
    }

    let isMounted = true;
    setVerificationError(null);
    setVerificationError(null);

    axiosInstance
      .get("/subscriptions/creator/current")
      .then((res) => {
        if (!isMounted) return;
        if (res?.data?.success !== true) {
          setVerificationError("Unable to verify your membership status. Please try again.");
          return;
        }
        if (res.data.data === null) {
          router.replace("/creator/subscription/plans?onboarding=true");
          return;
        }
        const subData = res.data.data;
        const validStatuses = new Set(["trialing", "active", "past_due", "suspended", "canceled", "expired"]);
        const isValidSub =
          subData &&
          typeof subData === "object" &&
          !Array.isArray(subData) &&
          typeof subData._id === "string" &&
          subData._id.trim().length > 0 &&
          typeof subData.status === "string" &&
          validStatuses.has(subData.status) &&
          typeof subData.billingCycle === "string" &&
          subData.creditBalance &&
          typeof subData.creditBalance === "object" &&
          typeof subData.creditBalance.currentBalance === "number";

        if (!isValidSub) {
          setVerificationError("Unable to verify your membership status. Please try again.");
          return;
        }

        const parseValidMs = (val) => {
          if (!val) return null;
          const ms = new Date(val).getTime();
          return Number.isFinite(ms) ? ms : null;
        };

        const nowMs = Date.now();
        const periodEndMs = parseValidMs(subData.currentPeriodEnd);
        const trialEndMs = parseValidMs(subData.trialEndDate) ?? periodEndMs;
        const graceEndMs = parseValidMs(subData.gracePeriodEnd);
        const hasActiveAccess =
          (subData.status === "trialing" && trialEndMs !== null && trialEndMs > nowMs) ||
          (subData.status === "active" && periodEndMs !== null && periodEndMs > nowMs) ||
          (subData.status === "past_due" && graceEndMs !== null && graceEndMs >= nowMs) ||
          (subData.status === "canceled" && periodEndMs !== null && periodEndMs > nowMs);

        if (!hasActiveAccess) {
          setVerifiedPathname(null);
          router.replace("/creator/subscription/plans?membershipRequired=true");
          return;
        }
        setVerifiedPathname(pathname);
      })
      .catch(() => {
        if (!isMounted) return;
        setVerificationError("Unable to verify your membership status. Please check your connection and retry.");
      });

    return () => {
      isMounted = false;
    };
  }, [isExempt, pathname, router, retryCount]);

  if (!isExempt && verificationError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-bg-primary">
        <div className="max-w-md w-full p-6 rounded-2xl bg-card-bg border border-border-primary text-center space-y-4">
          <p className="text-sm font-semibold text-text-primary">{verificationError}</p>
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            Retry Verification
          </button>
        </div>
      </div>
    );
  }

  if (!isExempt && !verifiedPathname) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="w-7 h-7 rounded-full border-2 border-secondary border-t-transparent animate-spin" />
      </div>
    );
  }

  return children;
}

/**
 * Creator Panel Route Guard.
 * Protects all /creator/* routes. Allows only authenticated users with role === "creator".
 */
export default function CreatorGuard({ children }) {
  return (
    <AuthRouteGuard allowedRole="creator" roleLabel="Creator">
      <CreatorMembershipGate>{children}</CreatorMembershipGate>
    </AuthRouteGuard>
  );
}

