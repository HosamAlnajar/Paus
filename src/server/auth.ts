import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { rateLimit } from "@/lib/rate-limit";
import { db } from "./db";
import { appOrigins } from "@/lib/env";

// Sign-up attempts per minute per IP. Only raised for the E2E suite (playwright.config.ts).
const signUpPerMinute = Math.max(1, Number(process.env.AUTH_SIGNUP_LIMIT_PER_MIN) || 5);

export const auth = betterAuth({
  appName: "Paus",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  // Phone/tablet reach the app via the LAN address, so it must be trusted too.
  trustedOrigins: appOrigins(),
  database: prismaAdapter(db, { provider: "sqlite" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      // Set only by server code (createFamily / acceptInvite), never from sign-up input.
      familyId: { type: "string", required: false, input: false },
      // Never settable through the API; only via `npm run admin`.
      role: { type: "string", required: false, input: false, defaultValue: "guardian" },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: signUpPerMinute },
    },
  },
  hooks: {
    // Per-account login throttle. Unlike Better Auth's IP-based limit it cannot be bypassed by
    // spoofing X-Forwarded-For (there is no trusted reverse proxy in the LAN setup).
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const email = String((ctx.body as { email?: unknown } | undefined)?.email ?? "")
        .trim()
        .toLowerCase()
        .slice(0, 254);
      if (email && !rateLimit(`signin:${email}`, 10, 15 * 60_000)) {
        throw new APIError("TOO_MANY_REQUESTS", { message: "Too many attempts" });
      }
    }),
  },
  // Behind Cloudflare Tunnel set TRUSTED_IP_HEADER=cf-connecting-ip (see README).
  ...(process.env.TRUSTED_IP_HEADER
    ? { advanced: { ipAddress: { ipAddressHeaders: [process.env.TRUSTED_IP_HEADER.trim().toLowerCase()] } } }
    : {}),
  telemetry: { enabled: false },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
