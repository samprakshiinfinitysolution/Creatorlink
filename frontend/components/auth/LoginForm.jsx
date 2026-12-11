"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { login, loginWithGoogle } from "@/redux/auth/auth_slice";
import { getCreatorProfile } from "@/redux/creator/profile/profile_slice";
import { getBrandProfile } from "@/redux/brand/profile/profile_slice";
import { getGoogleClientId } from "@/redux/auth/auth_api";
import { requestGoogleAuthCode } from "@/lib/googleAuth";
import axiosInstance from "@/lib/axios";

// =========================================================
// SVG ICONS
// =========================================================
function CloseIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function MailIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
      />
    </svg>
  );
}

function LockIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
      />
    </svg>
  );
}

function GoogleIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.15C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.99-3.15z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

function AppleIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.68-.83 1.14-1.99.98-3.17-1 .04-2.22.67-2.91 1.48-.62.72-1.16 1.89-.99 3.03 1.12.09 2.24-.51 2.92-1.34z" />
    </svg>
  );
}

// =========================================================
// MAIN LOGIN FORM COMPONENT
// =========================================================
export default function LoginForm() {
  const router = useRouter();

  const dispatch = useDispatch();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState("creator");
  const [errorMsg, setErrorMsg] = useState(null);

  const executeGoogleLogin = async (roleToUse) => {
    const role = roleToUse || selectedRole || "creator";
    if (isLoading || isGoogleLoading) return;
    setErrorMsg(null);
    setIsGoogleLoading(true);

    try {
      let clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
      if (!clientId) {
        const config = await getGoogleClientId();
        clientId = config?.data?.clientId;
      }

      if (!clientId) {
        setErrorMsg("Google Client ID is not configured. Please contact support.");
        setIsGoogleLoading(false);
        return;
      }

      const code = await requestGoogleAuthCode(clientId);
      const resultAction = await dispatch(loginWithGoogle({ code, role }));

      if (loginWithGoogle.fulfilled.match(resultAction)) {
        setIsRoleModalOpen(false);
        const user = resultAction.payload?.data?.user;
        const assignedRole = user?.role || role;

        if (assignedRole === "creator") {
          try {
            const profileAction = await dispatch(getCreatorProfile());
            if (getCreatorProfile.fulfilled.match(profileAction)) {
              const profile = profileAction.payload?.data;
              if (profile?.isOnboarded) {
                try {
                  const subRes = await axiosInstance.get("/subscriptions/creator/current");
                  if (subRes?.data?.success !== true) {
                    setErrorMsg("Unable to verify your membership status. Please try again.");
                    return;
                  }
                  if (subRes.data.data === null) {
                    router.push("/creator/subscription/plans?onboarding=true");
                  } else {
                    router.push("/creator/dashboard");
                  }
                } catch {
                  setErrorMsg("Unable to verify your membership status. Please try again.");
                  return;
                }
              } else {
                router.push("/creator/onboarding");
              }
            } else {
              router.push("/creator/onboarding");
            }
          } catch {
            router.push("/creator/onboarding");
          }
        } else if (assignedRole === "brand") {
          try {
            const profileAction = await dispatch(getBrandProfile());
            if (getBrandProfile.fulfilled.match(profileAction)) {
              const profile = profileAction.payload?.data;
              if (profile?.isOnboarded) {
                router.push("/brand/dashboard");
              } else {
                router.push("/brand/onboarding");
              }
            } else {
              router.push("/brand/onboarding");
            }
          } catch {
            router.push("/brand/onboarding");
          }
        } else if (assignedRole === "admin") {
          router.push("/admin/dashboard");
        } else {
          setErrorMsg("Account role not recognized. Please contact support.");
        }
      } else {
        const message =
          resultAction.payload ||
          resultAction.error?.message ||
          "Google login failed. Please try again.";
        setErrorMsg(message);
      }
    } catch (err) {
      setErrorMsg(err.message || "Google sign-in was interrupted. Please try again.");
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;

    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg("Email and password are required");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters");
      return;
    }

    setIsLoading(true);

    try {
      const credentials = {
        email: email.trim(),
        password
      };

      const resultAction = await dispatch(login(credentials));

      if (login.fulfilled.match(resultAction)) {
        const user = resultAction.payload?.data?.user;
        const role = user?.role;

        if (role === "creator") {
          try {
            const profileAction = await dispatch(getCreatorProfile());
            if (getCreatorProfile.fulfilled.match(profileAction)) {
              const profile = profileAction.payload?.data;
              if (profile?.isOnboarded) {
                try {
                  const subRes = await axiosInstance.get("/subscriptions/creator/current");
                  if (subRes?.data?.success !== true) {
                    setErrorMsg("Unable to verify your membership status. Please try again.");
                    return;
                  }
                  if (subRes.data.data === null) {
                    router.push("/creator/subscription/plans?onboarding=true");
                  } else {
                    router.push("/creator/dashboard");
                  }
                } catch {
                  setErrorMsg("Unable to verify your membership status. Please try again.");
                  return;
                }
              } else {
                router.push("/creator/onboarding");
              }
            } else {
              router.push("/creator/onboarding");
            }
          } catch {
            router.push("/creator/onboarding");
          }
        } else if (role === "brand") {
          try {
            const profileAction = await dispatch(getBrandProfile());
            if (getBrandProfile.fulfilled.match(profileAction)) {
              const profile = profileAction.payload?.data;
              if (profile?.isOnboarded) {
                router.push("/brand/dashboard");
              } else {
                router.push("/brand/onboarding");
              }
            } else {
              router.push("/brand/onboarding");
            }
          } catch {
            router.push("/brand/onboarding");
          }
        } else if (role === "admin") {
          router.push("/admin/dashboard");
        } else {
          setErrorMsg("Account role not recognized. Please contact support.");
        }
      } else {
        const message =
          resultAction.payload ||
          resultAction.error?.message ||
          "Invalid email or password";
        setErrorMsg(message);
      }
    } catch {
      setErrorMsg("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full h-full min-h-screen bg-background text-foreground flex flex-col justify-between p-6 sm:p-10 lg:p-16">
      {/* =========================================================
          MOBILE TOP BRANDING HEADER (VISIBLE ON SMALL SCREENS)
      ========================================================= */}
      <div className="block lg:hidden text-center mb-6 pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-serif text-2xl font-medium tracking-wide text-foreground"
        >
          <span>CREATORLINK</span>
          <span className="text-secondary text-2xl leading-none">✦</span>
        </Link>
      </div>

      {/* =========================================================
          CENTERED LOGIN CARD CONTAINER (SHIFTED SLIGHTLY LEFT ON DESKTOP)
      ========================================================= */}
      <div className="my-auto max-w-md w-full mx-auto lg:-translate-x-[72px]">
        <div className="bg-surface text-foreground rounded-2xl sm:rounded-3xl p-6 sm:p-10 border border-border-theme shadow-sm transition-colors duration-300">
          {/* Card Title */}
          <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-tight text-foreground mb-2">
            Welcome back
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary font-sans mb-8">
            Enter your email to sign in to your CreatorLink account.
          </p>

          {/* Error Alert */}
          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-sans font-medium leading-relaxed">
              {errorMsg}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email Field */}
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="text-xs font-semibold uppercase tracking-wider text-foreground block font-sans"
              >
                Email
              </label>

              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-text-secondary pointer-events-none">
                  <MailIcon />
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@collabstr.com"
                  required
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-background border border-border-theme text-foreground placeholder:text-text-secondary/50 text-sm font-sans focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary transition-all"
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-xs font-semibold uppercase tracking-wider text-foreground block font-sans"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-secondary hover:underline font-sans font-medium transition-all"
                >
                  Forgot password?
                </Link>
              </div>

              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-text-secondary pointer-events-none">
                  <LockIcon />
                </span>
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={6}
                  required
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-background border border-border-theme text-foreground placeholder:text-text-secondary/50 text-sm font-sans focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary transition-all"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-secondary hover:bg-secondary-dark disabled:opacity-60 disabled:cursor-not-allowed text-white font-sans font-semibold text-sm tracking-wide shadow-xs hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300 cursor-pointer mt-2"
            >
              {isLoading ? (
                <span className="inline-flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Logging in...</span>
                </span>
              ) : (
                <span>Log in with Email</span>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-6 flex items-center justify-center">
            <div className="w-full border-t border-border-theme" />
            <span className="absolute bg-surface px-3 text-xs text-text-secondary font-sans uppercase tracking-wider">
              or
            </span>
          </div>

          {/* Social Login Buttons */}
          <div className="space-y-3">
            {/* Google Button */}
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setIsRoleModalOpen(true);
              }}
              disabled={isLoading || isGoogleLoading}
              className="w-full inline-flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-background hover:bg-surface-muted disabled:opacity-60 disabled:cursor-not-allowed border border-border-theme text-foreground font-sans font-semibold text-xs sm:text-sm transition-all duration-200 cursor-pointer"
            >
              {isGoogleLoading ? (
                <span className="inline-flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-secondary" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Connecting to Google...</span>
                </span>
              ) : (
                <>
                  <GoogleIcon />
                  <span>Log in with Google</span>
                </>
              )}
            </button>

            {/* Apple Button */}
            <button
              type="button"
              className="w-full inline-flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-background hover:bg-surface-muted border border-border-theme text-foreground font-sans font-semibold text-xs sm:text-sm transition-all duration-200 cursor-pointer"
            >
              <AppleIcon />
              <span>Log in with Apple</span>
            </button>
          </div>

          {/* Sign up Link */}
          <div className="mt-8 text-center text-xs sm:text-sm text-text-secondary font-sans">
            <span>Don&apos;t have an account? </span>
            <Link
              href="/signup"
              className="text-secondary font-semibold hover:underline transition-all"
            >
              Sign up here
            </Link>
          </div>
        </div>
      </div>

      {/* =========================================================
          ROLE SELECTION MODAL FOR GOOGLE SIGN-IN
      ========================================================= */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="fixed inset-0"
            onClick={() => !isGoogleLoading && setIsRoleModalOpen(false)}
          />
          <div className="relative z-10 bg-surface border border-border-theme rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-7 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-secondary/15 text-secondary border border-secondary/20 uppercase tracking-wide">
                  Continue with Google
                </span>
                <h3 className="font-serif font-semibold text-xl text-foreground mt-1.5">
                  Choose Account Type
                </h3>
                <p className="text-xs text-text-secondary mt-1">
                  Are you continuing as a Brand or a Creator?
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRoleModalOpen(false)}
                disabled={isGoogleLoading}
                className="p-1.5 rounded-xl text-text-secondary hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer disabled:opacity-50"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Role Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Creator Card */}
              <div
                onClick={() => setSelectedRole("creator")}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between text-left ${
                  selectedRole === "creator"
                    ? "border-secondary bg-secondary/10 shadow-sm"
                    : "border-border-theme bg-background hover:border-secondary/40"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center font-bold text-lg">
                    🎨
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedRole === "creator"
                        ? "border-secondary bg-secondary text-white"
                        : "border-border-theme bg-surface"
                    }`}
                  >
                    {selectedRole === "creator" && (
                      <span className="text-[10px] font-bold">✓</span>
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="font-serif font-semibold text-sm text-foreground">
                    I&apos;m a Creator
                  </h4>
                  <p className="text-[11px] text-text-secondary mt-1 leading-snug">
                    Monetize content, apply to campaigns & showcase portfolio.
                  </p>
                </div>
              </div>

              {/* Brand Card */}
              <div
                onClick={() => setSelectedRole("brand")}
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between text-left ${
                  selectedRole === "brand"
                    ? "border-secondary bg-secondary/10 shadow-sm"
                    : "border-border-theme bg-background hover:border-secondary/40"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-lg">
                    🏢
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      selectedRole === "brand"
                        ? "border-secondary bg-secondary text-white"
                        : "border-border-theme bg-surface"
                    }`}
                  >
                    {selectedRole === "brand" && (
                      <span className="text-[10px] font-bold">✓</span>
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="font-serif font-semibold text-sm text-foreground">
                    I&apos;m a Brand
                  </h4>
                  <p className="text-[11px] text-text-secondary mt-1 leading-snug">
                    Discover creators, launch campaigns & manage collabs.
                  </p>
                </div>
              </div>
            </div>

            {/* Error Message inside modal if Google fails */}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-sans">
                {errorMsg}
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => executeGoogleLogin(selectedRole)}
                disabled={isGoogleLoading}
                className="w-full inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-foreground text-background hover:opacity-90 disabled:opacity-60 text-xs sm:text-sm font-semibold shadow-md transition-all cursor-pointer"
              >
                {isGoogleLoading ? (
                  <span className="inline-flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-secondary" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Connecting to Google...</span>
                  </span>
                ) : (
                  <>
                    <GoogleIcon className="w-4 h-4" />
                    <span>
                      Continue with Google as {selectedRole === "brand" ? "Brand" : "Creator"}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsRoleModalOpen(false)}
                disabled={isGoogleLoading}
                className="w-full py-2 text-center text-xs text-text-secondary hover:text-foreground transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          BOTTOM TERMS & PRIVACY POLICY FOOTER
      ========================================================= */}
      <div className="mt-6 text-center text-xs text-text-secondary font-sans">
        <a href="#" className="hover:text-foreground transition-colors">
          Terms
        </a>
        <span className="mx-2 text-border-theme">✦</span>
        <a href="#" className="hover:text-foreground transition-colors">
          Privacy Policy
        </a>
      </div>
    </div>
  );
}
