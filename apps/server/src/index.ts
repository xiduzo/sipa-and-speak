import { trpcServer } from "@hono/trpc-server";
import { isModeratorEmail } from "@sip-and-speak/api";
import { createContext } from "@sip-and-speak/api/context";
import { conversationSubscribers } from "@sip-and-speak/api/contexts/conversation";
import {
  isEmailBlocklisted,
  moderationSubscribers,
} from "@sip-and-speak/api/contexts/moderation";
import { schedulingSubscribers } from "@sip-and-speak/api/contexts/scheduling";
import { createEventBus } from "@sip-and-speak/api/outbox/bus";
import { startRelay } from "@sip-and-speak/api/outbox/relay";
import { appRouter } from "@sip-and-speak/api/routers/index";
import { auth } from "@sip-and-speak/auth";
import {
  ALUMNI_REGISTRY_ERROR,
  ALUMNI_REGISTRY_UNAVAILABLE_ERROR,
  isAlumniEmail,
} from "@sip-and-speak/auth/alumni-registry";
import { validateTueDomain } from "@sip-and-speak/auth/domain-validation";
import { db } from "@sip-and-speak/db";
import { env } from "@sip-and-speak/env/server";
import { notificationSubscribers } from "@sip-and-speak/notifications";
import type { Context } from "hono";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

// Deliver outbox events to every subscriber. In-process for now; a dedicated
// worker role will run the relay later. Each context's cascades (Scheduling,
// Conversation, Moderation — ADR-0005) come first so a cascade's state change
// lands before the push for the same event goes out.
// No shutdown hook needed: rows are durable and an abandoned lease expires.
startRelay({
  db,
  bus: createEventBus([
    ...schedulingSubscribers,
    ...conversationSubscribers,
    ...moderationSubscribers,
    ...notificationSubscribers,
  ]),
});

const app = new Hono();

app.use(logger());
app.use(
  "/*",
  cors({
    origin: env.CORS_ORIGIN,
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

async function handleSendOtp(c: Context): Promise<Response> {
  // Read raw body ONCE — avoids consuming the stream twice
  const rawBody = await c.req.raw.text().catch(() => "{}");
  const email: string = (() => {
    try {
      return (JSON.parse(rawBody) as { email?: string }).email ?? "";
    } catch {
      return "";
    }
  })();

  // #109 — Block removed Students from re-registering
  if (await isEmailBlocklisted(email)) {
    return c.json(
      { message: "This email is not eligible for registration" },
      400
    );
  }

  if (validateTueDomain(email) || isModeratorEmail(email)) {
    // Valid TU/e institutional email, or a moderator on the allowlist —
    // proceed to OTP dispatch. Moderators bypass the domain gate so they
    // can always reach an authenticated session for admin actions.
    const newReq = new Request(c.req.raw, { body: rawBody });
    return auth.handler(newReq);
  }

  // Not a TU/e domain — check the alumni registry
  let isAlumni: boolean;
  try {
    isAlumni = await isAlumniEmail(email);
  } catch {
    return c.json({ message: ALUMNI_REGISTRY_UNAVAILABLE_ERROR }, 503);
  }

  if (!isAlumni) {
    return c.json({ message: ALUMNI_REGISTRY_ERROR }, 400);
  }

  // Re-create request with buffered body so auth.handler can read it
  const newReq = new Request(c.req.raw, { body: rawBody });
  return auth.handler(newReq);
}

app.post("/api/auth/email-otp/send-verification-otp", handleSendOtp);
app.post("/api/auth/sign-in/email-otp", async (c) => {
  const res = await auth.handler(c.req.raw);
  if (res.status >= 500) {
    console.error("[auth sign-in 500]", await res.clone().text());
  }
  return res;
});

app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: (_opts, context) => createContext({ context }),
  })
);

app.get("/", (c) => c.text("OK"));

app.onError((err, c) => {
  console.error("[server error]", err);
  return c.json({ message: err.message }, 500);
});

export default app;
