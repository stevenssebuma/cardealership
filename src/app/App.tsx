import { lazy, Suspense, type ReactNode } from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";

import { RouteErrorBoundary, RouteLoading } from "./components/routing/RouteFeedback";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { PublicOnlyRoute } from "./components/auth/PublicOnlyRoute";
import { AuthProvider } from "./context/auth";
import { useAuth } from "../features/auth/hooks";

const AdminDashboard = lazy(() =>
  import("./components/admin/AdminDashboard").then((module) => ({
    default: module.AdminDashboard,
  })),
);
const AdminChatPage = lazy(() =>
  import("../pages/AdminChat/AdminChatPage").then((module) => ({
    default: module.AdminChatPage,
  })),
);
const AdminChatProvider = lazy(() =>
  import("../features/admin-chat/context/AdminChatContext").then((module) => ({
    default: module.AdminChatProvider,
  })),
);
const AdminPage = lazy(() =>
  import("../pages/Admin/AdminPage").then((module) => ({
    default: module.AdminPage,
  })),
);
const HomePage = lazy(() =>
  import("../pages/Home/HomePage").then((module) => ({
    default: module.HomePage,
  })),
);
const LoginPage = lazy(() =>
  import("../pages/Login/LoginPage").then((module) => ({
    default: module.LoginPage,
  })),
);
const RegisterPage = lazy(() =>
  import("../pages/Register/RegisterPage").then((module) => ({
    default: module.RegisterPage,
  })),
);
const SettingsPage = lazy(() =>
  import("../pages/Settings/SettingsPage").then((module) => ({
    default: module.SettingsPage,
  })),
);
const VehicleDetailsPage = lazy(() =>
  import("../pages/Cars/VehicleDetailsPage").then((module) => ({
    default: module.VehicleDetailsPage,
  })),
);
const StorefrontVehiclePage = lazy(() =>
  import("../features/storefront/StorefrontVehiclePage").then((module) => ({
    default: module.StorefrontVehiclePage,
  })),
);

const TestTasks = (import.meta as ImportMeta & { env: { DEV: boolean } }).env.DEV
  ? lazy(() => import("../pages/TestTasks/TestTasks"))
  : null;

function AdminChatLayout() {
  const { user } = useAuth();

  if (user?.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return (
    <AdminChatProvider>
      <Outlet />
    </AdminChatProvider>
  );
}

function DevelopmentAdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  return user?.role === "admin" ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RouteErrorBoundary>
          <Suspense fallback={<RouteLoading />}>
            <Routes>
              {TestTasks && (
                <Route
                  path="/test"
                  element={
                    <ProtectedRoute>
                      <DevelopmentAdminRoute>
                        <TestTasks />
                      </DevelopmentAdminRoute>
                    </ProtectedRoute>
                  }
                />
              )}

              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/cars/:id" element={<VehicleDetailsPage />} />
              <Route path="/vehicles/:id" element={<StorefrontVehiclePage />} />

              <Route
                path="/Admin"
                element={
                  <ProtectedRoute>
                    <AdminChatLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminPage />} />
                <Route path="inventory" element={<AdminDashboard />} />
                <Route path="chat" element={<AdminChatPage />} />
              </Route>

              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route path="/*" element={<HomePage />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}
