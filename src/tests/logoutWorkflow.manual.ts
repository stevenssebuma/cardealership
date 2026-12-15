import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const logoutButton = readFileSync("src/features/auth/components/LogoutButton.tsx", "utf8");
const authContext = readFileSync("src/app/context/auth.tsx", "utf8");

assert.ok(logoutButton.includes("const { logout } = useAuth()"));
assert.ok(logoutButton.includes("const navigate = useNavigate()"));
assert.ok(logoutButton.includes('type="button"'));
assert.ok(logoutButton.includes("logout();"));
assert.ok(logoutButton.includes('navigate("/", { replace: true })'));
assert.ok(authContext.includes("clearStoredSession();"));
assert.ok(authContext.includes("setState(createUnauthenticatedState())"));

for (const path of [
  "src/features/storefront/StorefrontLandingPage.tsx",
  "src/features/storefront/StorefrontVehiclePage.tsx",
  "src/pages/Settings/SettingsPage.tsx",
  "src/pages/Admin/AdminPage.tsx",
  "src/pages/AdminChat/AdminChatPage.tsx",
  "src/app/components/admin/AdminDashboard.tsx",
]) {
  assert.ok(readFileSync(path, "utf8").includes("<LogoutButton"), `${path} must expose logout`);
}

console.log(JSON.stringify({ suite: "logoutWorkflow", passed: 13, failed: 0 }));
