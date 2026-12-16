"use client";

import React from "react";
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { usePathname, useRouter } from "next/navigation";
import AuthRouteGuard from "@/components/auth/AuthRouteGuard";
import axiosInstance from "@/lib/axios";
import { getBrandProfile } from "@/redux/brand/profile/profile_slice";

const MEMBERSHIP_EXEMPT_PATHS = [
  "/brand/onboarding",
  "/brand/subscription/plans",
  "/brand/subscription",
  "/brand/profile",
  "/brand/settings"
];

function BrandMembershipGate({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch();
  const [verification, setVerification] = useState({ path: null, verified: false, error: null });
  const [attempt, setAttempt] = useState(0);
  const exempt = MEMBERSHIP_EXEMPT_PATHS.some((path) => pathname === path || pathname?.startsWith(`${path}/`));

  useEffect(() => {
    if (exempt) return;
    let mounted = true;
    const verifyBrandAccess = async () => {
      try {
        const profileAction = await dispatch(getBrandProfile({ force: true }));
        if (!mounted) return;
        if (!getBrandProfile.fulfilled.match(profileAction)) {
          setVerification({ path: pathname, verified: false, error: "Unable to verify your Brand profile. Retry or complete onboarding before accessing this page." });
          return;
        }
        const profile = profileAction.payload?.data;
        if (!profile || typeof profile.isOnboarded !== "boolean") {
          setVerification({ path: pathname, verified: false, error: "Unable to confirm Brand onboarding status. Retry before accessing this page." });
          return;
        }
        if (!profile.isOnboarded) {
          router.replace("/brand/onboarding");
          return;
        }

        const response = await axiosInstance.get("/subscriptions/status");
        if (!mounted) return;
        if (response?.data?.success !== true || typeof response.data.data?.hasEntitlement !== "boolean") {
          setVerification({ path: pathname, verified: false, error: "Unable to verify your Brand subscription. Please retry." });
        } else if (!response.data.data.hasEntitlement) {
          setVerification({ path: pathname, verified: false, error: null });
          router.replace("/brand/subscription/plans?membershipRequired=true");
        } else {
          setVerification({ path: pathname, verified: true, error: null });
        }
      } catch {
        if (mounted) setVerification({ path: pathname, verified: false, error: "Unable to verify your Brand membership. Check your connection and retry." });
      }
    };
    verifyBrandAccess();
    return () => { mounted = false; };
  }, [attempt, dispatch, exempt, pathname, router]);

  const canRenderChildren = exempt || verification.verified;
  const error = verification.path === pathname ? verification.error : null;

  return (
    <>
      {canRenderChildren && children}
      {!canRenderChildren && !error && (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="w-7 h-7 rounded-full border-2 border-secondary border-t-transparent animate-spin" />
        </div>
      )}
      {!canRenderChildren && error && (
        <div className="min-h-screen flex items-center justify-center p-6 bg-background text-foreground">
          <div className="max-w-md w-full p-6 rounded-2xl bg-surface border border-border-theme text-center space-y-4">
            <p className="text-sm font-semibold">{error}</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="px-4 py-2 rounded-xl bg-foreground text-background text-xs font-semibold">Retry</button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Brand Panel Route Guard.
 * Protects all /brand/* routes. Allows only authenticated users with role === "brand".
 */
export default function BrandGuard({ children }) {
  return (
    <AuthRouteGuard allowedRole="brand" roleLabel="Brand">
      <BrandMembershipGate>{children}</BrandMembershipGate>
    </AuthRouteGuard>
  );
}

