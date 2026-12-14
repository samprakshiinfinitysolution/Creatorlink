/** Resolve the only valid post-auth destination for a Brand account. */
export const getBrandMembershipRoute = async ({ profile, fetchMembershipStatus }) => {
  if (!profile || typeof profile.isOnboarded !== "boolean") {
    throw new Error("Unable to verify your Brand profile. Please retry.");
  }
  if (profile.isOnboarded === false) return "/brand/onboarding";
  if (typeof fetchMembershipStatus !== "function") {
    throw new Error("Brand membership status verification is unavailable");
  }

  const response = await fetchMembershipStatus();
  const data = response?.data?.data;
  if (response?.data?.success !== true || typeof data?.hasEntitlement !== "boolean") {
    throw new Error("Unable to verify your Brand membership status. Please try again.");
  }
  return data.hasEntitlement ? "/brand/dashboard" : "/brand/subscription/plans";
};
