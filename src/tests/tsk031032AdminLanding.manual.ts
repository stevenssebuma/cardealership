import assert from "node:assert/strict";
import { getAuthenticatedDestination, getAuthenticatedLandingPath } from "../app/components/auth/routeAccess";
import { readFileSync } from "node:fs";

assert.equal(getAuthenticatedLandingPath(), "/");
assert.equal(getAuthenticatedDestination(null, "admin"), "/");
assert.equal(getAuthenticatedDestination("/Admin/inventory", "admin"), "/");
assert.equal(getAuthenticatedDestination("/cars/1", "user"), "/cars/1");
assert.equal(getAuthenticatedDestination("//evil.example", "user"), "/");
const publicOnly = readFileSync("src/app/components/auth/PublicOnlyRoute.tsx", "utf8");
const loginForm = readFileSync("src/features/auth/components/LoginForm.tsx", "utf8");
const adminLink = readFileSync("src/features/auth/components/AdminDashboardLink.tsx", "utf8");
assert.ok(publicOnly.includes("getAuthenticatedDestination(searchParams.get(\"redirect\"), user?.role)"));
assert.ok(loginForm.includes("getAuthenticatedDestination(searchParams.get(\"redirect\"), result.session.user.role)"));
assert.ok(adminLink.includes('user?.role !== "admin"'));
assert.ok(adminLink.includes('to="/Admin/inventory"'));
console.log(JSON.stringify({suite:"tsk031032AdminLanding",passed:9,failed:0}));
