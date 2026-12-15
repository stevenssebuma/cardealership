export type RouteDecision = "loading" | "allow" | "redirect-login" | "redirect-authenticated";

export function getProtectedRouteDecision(isAuthReady: boolean, isAuthenticated: boolean): RouteDecision {
  if (!isAuthReady) return "loading";
  return isAuthenticated ? "allow" : "redirect-login";
}

export function getPublicOnlyRouteDecision(isAuthReady: boolean, isAuthenticated: boolean): RouteDecision {
  if (!isAuthReady) return "loading";
  return isAuthenticated ? "redirect-authenticated" : "allow";
}

export function getSafeRedirectPath(value: string | null, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

/** Every signed-in account returns to the public storefront. */
export function getAuthenticatedLandingPath(): string {
  return "/";
}

export function getAuthenticatedDestination(value: string | null, role?: string | null): string {
  const landingPath = getAuthenticatedLandingPath();
  return role === "admin" ? landingPath : getSafeRedirectPath(value, landingPath);
}
