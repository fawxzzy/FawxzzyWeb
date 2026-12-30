// Mirror of the Supabase Auth "Redirect URLs" allow list, read live from the Supabase dashboard
// (read-only) on 2026-11-15. Supabase matches these EXACTLY, query string included; an unmatched
// redirect falls back to the Site URL. Provider settings cannot be changed from this repo: if the
// dashboard list changes, update this fixture in the same PR as the code that needs it.
// 2026-12-29: the 4 Finance entries (sign-up and recovery, each with and without the OAuth continuation)
// are expected on the live list (added additively by the home session); confirm in the Supabase dashboard before relying on it.
export const SUPABASE_REDIRECT_ALLOWLIST = Object.freeze([
  "https://account.fawxzzy.com/auth/confirm",
  "https://account.fawxzzy.com/auth/confirm?app=fitness&returnTo=https%3A%2F%2Ffitness.fawxzzy.com%2F",
  "https://account.fawxzzy.com/auth/confirm?app=mazer&returnTo=https%3A%2F%2Fmazer.fawxzzy.com%2F",
  "https://account.fawxzzy.com/auth/confirm?app=finance&returnTo=https%3A%2F%2Ffinance.fawxzzy.com%2F",
  "https://account.fawxzzy.com/auth/confirm?app=finance&returnTo=%2Foauth%2Fauthorize",
  "https://account.fawxzzy.com/auth/callback",
  "https://account.fawxzzy.com/reset-password?recovery=1",
  "https://account.fawxzzy.com/reset-password?recovery=1&app=fitness",
  "https://account.fawxzzy.com/reset-password?recovery=1&app=mazer",
  "https://account.fawxzzy.com/reset-password?recovery=1&app=finance",
  "https://account.fawxzzy.com/reset-password?recovery=1&app=finance&returnTo=%2Foauth%2Fauthorize",
  "https://mazer.fawxzzy.com/",
  "https://mazer.fawxzzy.com/update-password",
]);
