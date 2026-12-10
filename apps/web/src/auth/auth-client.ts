import { polarClient } from "@polar-sh/better-auth";
import { env } from "@sip-and-speak/env/web";
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: env.VITE_SERVER_URL,
  plugins: [emailOTPClient(), polarClient()],
});
