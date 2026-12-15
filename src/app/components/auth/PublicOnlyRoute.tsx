import type { ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { LoadingSpinner } from "../../../components/common/LoadingSpinner/LoadingSpinner";
import { useAuth } from "../../../features/auth/hooks";
import { getAuthenticatedDestination, getPublicOnlyRouteDecision } from "./routeAccess";

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthReady, isAuthenticated, user } = useAuth();
  const [searchParams] = useSearchParams();
  const decision = getPublicOnlyRouteDecision(isAuthReady, isAuthenticated);

  if (decision === "loading") return <LoadingSpinner />;
  if (decision === "redirect-authenticated") {
    const destination = getAuthenticatedDestination(searchParams.get("redirect"), user?.role);
    return <Navigate to={destination} replace />;
  }
  return <>{children}</>;
}
