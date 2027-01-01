/**
 * Single source of truth for the per-app presentation tokens shared by the
 * account portal sign-in/reset screens (src/config/account.ts) and the
 * transactional auth email renderer (supabase/functions/auth-send-email).
 *
 * Plain ESM with no imports so the Next.js build and the Deno edge runtime can
 * both load it. tests/auth-email-contract.test.mjs fails if either consumer
 * (or the portal CSS base colors) drifts from these values.
 *
 * Presentation only. A theme never selects an Auth provider, callback, session
 * or return target.
 */

/** Base colors/fonts of the account auth screens (see utility.css). */
export const authThemeBase = Object.freeze({
  /** Carbon ink `--cb-k1` #0b0c0d since 2026-12-31 (was the green-cast #070b09); equals the utility.css base. */
  canvasHex: "#0b0c0d",
  textHex: "#f5f5f7",
  /** `--muted` in tokens-and-reset.css, space separated RGB. */
  mutedRgb: "174 174 182",
  fontFamily: '"Segoe UI Variable", "Helvetica Neue", Arial, sans-serif',
  /**
   * Origin that serves the email app icons: the account host, which is the
   * same deployment as the portal and the host every email link points to.
   */
  emailAssetOrigin: "https://account.fawxzzy.com",
});

/**
 * Carbon frame of the auth emails (2026-12-31): the neutral slab, edge, well and etched-text
 * colors of the public Carbon site, copied from the tokens in src/components/carbon/carbon.css
 * (`--cb-k0`, `--cb-k3`, `--cb-edge`, `--cb-soft`). Email only: the portal auth screens keep
 * their own styles. The per-app accent stays the one bright color (button, code, links, the
 * LED by the kicker), as lime is on the site. tests/auth-email-contract.test.mjs fails if a
 * value drifts from carbon.css.
 */
export const authEmailCarbon = Object.freeze({
  /** `--cb-k3`: the card (slab face). */
  slabHex: "#161718",
  /** `--cb-k0`: recessed wells (icon pocket, code box). */
  wellHex: "#070808",
  /** `--cb-edge`: slab and well edges. */
  edgeHex: "#3c3f42",
  /** `--cb-soft`: the etched kicker text. */
  softHex: "#c3c5c7",
  /** `--cb-rule` (white at 10%) flattened over the slab: the hairline above the footer. */
  ruleHex: "#2d2e2f",
  /** Monospace stack of the site's etched labels, without the webfont. */
  monoFamily: '"Consolas", "Courier New", ui-monospace, monospace',
});

/**
 * Per-app tokens. `kicker` is the product marker printed above the screen
 * title; `accentRgb` is the `--auth-accent` value; `accountLabel` is the
 * neutral wording used in the "why you are receiving this" line.
 *
 * `iconPath` is the app icon the portal auth screens show; `emailIconPath` is
 * the same artwork as a PNG (email clients do not all show WebP), a byte-exact
 * copy of the app's own branding output (provenance in
 * docs/runbooks/auth-email-hook.md; Finance is rendered here from its pinned
 * source by scripts/render-finance-icon.mjs). Sent emails keep pointing at
 * `emailIconPath` forever, so never rename or delete those files. Finance
 * accent (179 237 55) is the lime ring of its icon v2 (#b3ed37, the Finance app's own measured lime).
 *
 * `emailAccentRgb` (optional) overrides the accent in emails only; no theme sets it today. The
 * default Fawxzzy theme uses the Carbon site lime (`--cb-lime` #c8f818, the fox's eyes) in emails
 * (since 2026-12-31) and on the portal sign-in screens (since 2026-12-31, was sage 147 184 148).
 */
export const authThemes = Object.freeze({
  website: Object.freeze({
    id: "website",
    kicker: "Fawxzzy",
    accentRgb: "200 248 24",
    accountLabel: "Fawxzzy account",
    iconPath: "/app/icon-192.png",
    emailIconPath: "/email/icons/website-192.png",
  }),
  fitness: Object.freeze({
    id: "fitness",
    kicker: "Fawxzzy Fitness",
    accentRgb: "160 223 56",
    accountLabel: "Fawxzzy Fitness account",
    iconPath: "/apps/fitness/storefront-icon.webp",
    emailIconPath: "/email/icons/fitness-192.png",
  }),
  mazer: Object.freeze({
    id: "mazer",
    kicker: "Mazer",
    accentRgb: "53 238 224",
    accountLabel: "Mazer account",
    iconPath: "/apps/mazer/storefront-icon.webp",
    emailIconPath: "/email/icons/mazer-192.png",
  }),
  finance: Object.freeze({
    id: "finance",
    kicker: "Fawxzzy Finance",
    accentRgb: "179 237 55",
    accountLabel: "Fawxzzy Finance account",
    iconPath: "/apps/finance/storefront-icon.webp",
    emailIconPath: "/email/icons/finance-192.png",
  }),
});

/** The accent an email uses for `theme`: `emailAccentRgb` when set, else `accentRgb`. */
export function emailAccentRgb(theme) {
  return theme.emailAccentRgb ?? theme.accentRgb;
}

/** Same fallback rule as resolveAccountExperienceContext in the portal. */
export function resolveAuthTheme(rawApp) {
  if (typeof rawApp !== "string") return authThemes.website;
  if (!Object.prototype.hasOwnProperty.call(authThemes, rawApp)) return authThemes.website;
  return authThemes[rawApp];
}

/**
 * Select the theme from the `app` query parameter of the Auth redirect URL.
 * Mirrors the portal (useAccountExperienceContext): exactly one `app` value is
 * honoured; anything else (missing, repeated, unknown, malformed URL) is the
 * default Fawxzzy theme.
 */
export function resolveAuthThemeFromRedirect(redirectTo) {
  try {
    const apps = new URL(String(redirectTo)).searchParams.getAll("app");
    return resolveAuthTheme(apps.length === 1 ? apps[0] : null);
  } catch {
    return authThemes.website;
  }
}
