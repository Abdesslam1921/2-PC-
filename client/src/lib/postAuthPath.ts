export type PostAuthUser = {
  role?: string | null;
  onboardingStatus?: string | null;
  onboarding_status?: string | null;
};

export function postAuthPath(
  user: PostAuthUser | null | undefined
): string {
  const role = user?.role ?? "";
  if (role === "super_admin" || role === "admin") return "/dashboard";
  const onboardingStatus =
    user?.onboardingStatus ?? user?.onboarding_status ?? null;
  if (
    (role === "merchant" || role === "user") &&
    onboardingStatus !== "completed"
  ) {
    return "/stores/new";
  }
  return "/dashboard";
}
