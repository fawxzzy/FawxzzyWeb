// Emulation harness contract for FawxzzyWeb: ONE data file read by scripts/emulation-playthrough.mjs,
// tests/emulation-harness.test.mjs and docs/emulation-harness.json (its `stateJump.index` and `devicePresets`
// point here). Nothing in this file is a real device or a real account: it describes emulated browsers, the
// fixture states the app can be put in through its local test mode, and the pages the playthrough walks.
//
// Test mode is the app's existing `auth_test=<scenario>` query switch (src/lib/auth/browser-adapter.ts,
// resolvePortalAuthAdapter): it only takes effect on a local-test origin (src/config/account.ts,
// isLocalAuthTestOrigin), so it is inert on account.fawxzzy.com, fawxzzy.com and Vercel origins. The mock
// server is the in-page test adapter (createTestAdapter) plus the `/api/projects/*` stub in the playthrough.

/** The seven device categories the Playbook rule requires. */
export const DEVICE_CATEGORIES = [
  "iphone-small",
  "iphone-large",
  "ipad",
  "android",
  "desktop",
  "safari-webkit",
  "standalone",
];

/**
 * Device presets. `engine` is the Playwright browser; `standalone` emulates the installed/home-screen display
 * mode (navigator.standalone and matchMedia('(display-mode: standalone)'), as ~/.claude/scripts/phone-shot.mjs
 * does). `insets` are CSS safe-area insets in px (notch / home bar) applied through the Chromium CDP safe-area
 * override; WebKit has no such override, so the WebKit rows carry none.
 */
export const DEVICES = [
  { id: "iphone-se", category: "iphone-small", engine: "chromium", width: 375, height: 667, dpr: 2, touch: true, mobile: true, insets: { top: 20, right: 0, bottom: 0, left: 0 } },
  { id: "iphone-pro-max", category: "iphone-large", engine: "chromium", width: 430, height: 932, dpr: 3, touch: true, mobile: true, insets: { top: 59, right: 0, bottom: 34, left: 0 } },
  { id: "ipad-portrait", category: "ipad", engine: "chromium", width: 820, height: 1180, dpr: 2, touch: true, mobile: true, insets: { top: 24, right: 0, bottom: 20, left: 0 } },
  { id: "android-pixel", category: "android", engine: "chromium", width: 412, height: 915, dpr: 2.625, touch: true, mobile: true, insets: { top: 24, right: 0, bottom: 0, left: 0 } },
  { id: "desktop-chromium", category: "desktop", engine: "chromium", width: 1440, height: 900, dpr: 1, touch: false, mobile: false },
  { id: "iphone-14-webkit", category: "safari-webkit", engine: "webkit", width: 390, height: 844, dpr: 3, touch: true, mobile: true },
  { id: "iphone-14-standalone", category: "standalone", engine: "chromium", width: 390, height: 844, dpr: 3, touch: true, mobile: true, standalone: true, insets: { top: 47, right: 0, bottom: 34, left: 0 } },
];

/** prefers-color-scheme values emulated for every device and page. The site ships one dark theme. */
export const COLOR_SCHEMES = ["light", "dark"];

/**
 * State jump index: every page/state the playthrough can open directly by URL. `testState` is the
 * `auth_test` value (null = none needed) that puts the in-page account adapter in that state; `server`
 * names the `/api/projects/*` stub reply, when the page needs one.
 */
export const SCENARIOS = [
  { id: "home", path: "/", surface: "public bio home (wolf, hello line, bio, See my apps, LinkedIn and GitHub)", testState: null },
  { id: "apps", path: "/apps", surface: "public app catalog (apps, games, For developers)", testState: null },
  { id: "about", path: "/about", surface: "public About page (experience, education, skills)", testState: null },
  { id: "login", path: "/login?auth_test=success", surface: "account portal, signed out", testState: "success" },
  { id: "account", path: "/account?auth_test=session", surface: "account portal, signed in (fixture session)", testState: "session" },
  { id: "new-password", path: "/reset-password?recovery=1&auth_test=session", surface: "account portal, password recovery", testState: "session" },
  { id: "projects", path: "/projects?auth_test=session", surface: "owner Projects boards (synthetic cards)", testState: "session", server: "owner", ready: "nav[aria-label='Project boards']" },
];

/** Layout shift budget for one page load plus a short settle (Google's "good" threshold). */
export const CLS_BUDGET = 0.1;

/** The fixture board served to /projects: synthetic text only, so no real card text reaches screenshots. */
export function syntheticOwnerSnapshot(real) {
  const boards = real.boards.slice(0, 4).map((board, boardIndex) => ({
    id: board.id,
    name: board.name,
    cards: board.cards.slice(0, 5).map((card, cardIndex) => ({
      ...card,
      id: `EMU-${boardIndex + 1}${String(cardIndex + 1).padStart(2, "0")}`,
      title: `Sample card ${boardIndex + 1}.${cardIndex + 1}`,
      summary: "Synthetic emulation fixture text. It stands in for a real card and holds no project data.",
      sourceRevision: `sha256:${"0".repeat(64)}`,
      dependencies: [],
      parentId: null,
      duplicateOf: null,
      supersededBy: null,
    })),
  }));
  return { ...real, boards };
}
