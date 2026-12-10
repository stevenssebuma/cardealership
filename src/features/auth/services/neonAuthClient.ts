import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;

if (!authUrl) {
  throw new Error("VITE_NEON_AUTH_URL is required to use Neon Auth.");
}

export const neonAuthClient = createAuthClient(authUrl, {
  adapter: BetterAuthReactAdapter(),
});
