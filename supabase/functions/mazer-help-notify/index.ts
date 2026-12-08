import { handleHelpNotifyRequest } from "./handler.mjs";

// Mazer Help notification. Called by the database trigger and the pg_cron sweep (pg_net),
// authenticated by a per-call HMAC (x-mazer-notify-ts + x-mazer-notify-sig) (verify_jwt = false in supabase/config.toml).
Deno.serve((request: Request) =>
  handleHelpNotifyRequest(request, {
    env: {
      MAZER_HELP_NOTIFY_SECRET: Deno.env.get("MAZER_HELP_NOTIFY_SECRET"),
      MAZER_HELP_NOTIFY_FROM: Deno.env.get("MAZER_HELP_NOTIFY_FROM"),
      MAZER_HELP_NOTIFY_TO: Deno.env.get("MAZER_HELP_NOTIFY_TO"),
      AUTH_EMAIL_FROM: Deno.env.get("AUTH_EMAIL_FROM"),
      RESEND_API_KEY: Deno.env.get("RESEND_API_KEY"),
      SUPABASE_URL: Deno.env.get("SUPABASE_URL"),
      SUPABASE_SERVICE_ROLE_KEY: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    },
    fetchImpl: fetch,
  }),
);
