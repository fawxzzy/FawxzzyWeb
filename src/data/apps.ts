export type CatalogAsset = {
  sha256: string;
  source: string;
  src: string;
};

export type CatalogTrailer = {
  captionsSrc: string;
  description: string;
  durationLabel: string;
  poster: CatalogAsset;
  video: CatalogAsset;
};

export type CatalogOriginContract = {
  current: string;
  plannedCanonical: string;
  preserveOnCutover: string[];
};

type Accent = {
  from: string;
  glow: string;
  panel: string;
  to: string;
};

export type CatalogDetailMedia = CatalogAsset & {
  alt: string;
  caption: string;
  height: number;
  width: number;
};

export type CatalogProductStory = {
  description: string;
  eyebrow: string;
  id: string;
  media: CatalogDetailMedia[];
  points?: string[];
  title: string;
};

export type CatalogPlannedDirection = CatalogProductStory & {
  statusLabel: string;
};

export type CatalogAppDetail = {
  headline: string;
  plannedDirection?: CatalogPlannedDirection;
  statusSummary: string;
  stories: CatalogProductStory[];
};

export type CatalogDisplayAssets = {
  icon: CatalogAsset;
  poster?: CatalogAsset;
};

/**
 * "live": the product is deployed at origin.current and the catalog may offer Open / Add to home
 * screen. "coming-soon": the origin is reserved but not deployed; the catalog shows it honestly
 * (status text, no install claim, no launch analytics) and keeps it out of structured data.
 * Flip to "live" (and status to "Available now") in the same change that deploys the product.
 */
export type CatalogAvailability = "live" | "coming-soon";

export type CatalogApp = {
  accent: Accent;
  availability: CatalogAvailability;
  category: string;
  description: string;
  detail: CatalogAppDetail;
  display: CatalogDisplayAssets;
  icon: CatalogAsset;
  latestUpdate: string;
  name: string;
  origin: CatalogOriginContract;
  slug: string;
  status: string;
  tagline: string;
  trailer?: CatalogTrailer;
};

/** An app that carries the optional trailer and poster media (Fitness and Mazer today). */
export type CatalogShowcaseApp = CatalogApp & {
  display: CatalogDisplayAssets & { poster: CatalogAsset };
  trailer: CatalogTrailer;
};

export function isLiveApp(app: CatalogApp) {
  return app.availability === "live";
}

export const apps: CatalogApp[] = [
  {
    name: "Fitness",
    slug: "fitness",
    availability: "live",
    category: "Health & Fitness",
    status: "Available now",
    tagline: "Plan workouts, log sessions, and see your progress.",
    description:
      "Build a routine, train from today's plan, log the session, and keep your history close.",
    detail: {
      headline: "Plan the work. Log the session. See the progress.",
      stories: [
        {
          id: "today",
          eyebrow: "Your training day",
          title: "Know what you are doing when you arrive.",
          description:
            "Today brings the active routine, exercise order, training details, and next action into one calm view.",
          media: [
            {
              src: "/apps/fitness/detail/today.webp",
              width: 430,
              height: 932,
              alt: "Fitness Today screen showing a lower-body workout and Start action",
              caption: "Current app · Today",
              sha256: "996781D14AD85EDA0B94C0A38D931044B33CAAF4957C854183DF20A6F70F7422",
              source:
                "Responsive WebP derivative of the tracked Fitness today.png preview fixture at source commit 223982fb7ef93e760d7b0845378f5b05e196456b",
            },
          ],
        },
        {
          id: "session",
          eyebrow: "Inside the workout",
          title: "Log the set without losing the session.",
          description:
            "Exercises, targets, completed work, the session timer, and the finish action stay together while you train.",
          media: [
            {
              src: "/apps/fitness/detail/session.webp",
              width: 430,
              height: 932,
              alt: "Fitness active session screen with exercises, set logging, timer, and Finish action",
              caption: "Current app · Active session",
              sha256: "96DCD09FAB065E9342C7EBB134DCA504F40AB11A50D48AAE033F60121604A332",
              source:
                "Responsive WebP derivative of the tracked Fitness session.png preview fixture at source commit 223982fb7ef93e760d7b0845378f5b05e196456b",
            },
          ],
        },
        {
          id: "routine-history",
          eyebrow: "The longer view",
          title: "Shape the week. Read the work back.",
          description:
            "Routine structure keeps training days understandable, while history turns completed sessions into a useful record.",
          media: [
            {
              src: "/apps/fitness/detail/routines.webp",
              width: 430,
              height: 932,
              alt: "Fitness routine screen showing training and recovery days",
              caption: "Current app · Routine",
              sha256: "A348559817BD0808103DF12F95CEA1E4A62010F25E6BBA8DD6BAAC50E9B0DEBC",
              source:
                "Responsive WebP derivative of the tracked Fitness routines.png preview fixture at source commit 223982fb7ef93e760d7b0845378f5b05e196456b",
            },
            {
              src: "/apps/fitness/detail/history.webp",
              width: 430,
              height: 932,
              alt: "Fitness history screen summarizing three completed sessions",
              caption: "Current app · History",
              sha256: "174DE3AEE192F56B85F0028952E7708ED417ADEF4EA669AA94B5110483AF728F",
              source:
                "Responsive WebP derivative of the tracked Fitness history.png preview fixture at source commit 223982fb7ef93e760d7b0845378f5b05e196456b",
            },
          ],
        },
      ],
      statusSummary:
        "Available now at its current product home. Fawxzzy opens Fitness there without copying training data into this site.",
    },
    origin: {
      current: "https://fitness.fawxzzy.com",
      plannedCanonical: "https://fitness.fawxzzy.com",
      preserveOnCutover: ["https://fawxzzy-fitness-local.vercel.app"],
    },
    icon: {
      src: "/apps/fitness/icon.png",
      sha256: "5F1011EF2DB7A4725E991D5FB6347F3E589028669F74BC35F273E6E800F11F03",
      source:
        "Exact public readback of the current Fawxzzy Fitness production PWA icon at /app/icon-512.png on July 16, 2026",
    },
    display: {
      icon: {
        src: "/apps/fitness/storefront-icon.webp",
        sha256: "68EA981E132B52B38A8CF56A9C931361881A52B19CB302EEDC7502448F82A23E",
        source: "Responsive WebP derivative of the canonical Fitness icon for storefront display",
      },
      poster: {
        src: "/apps/fitness/storefront-poster.webp",
        sha256: "E12316F496C1216D0EF564DECC1CDCB0DA64403FDD057F002F1347C5EFECF225",
        source: "Responsive WebP derivative of the grounded Fitness walkthrough poster",
      },
    },
    latestUpdate: "New 60-second live product walkthrough",
    accent: {
      from: "#9BAF61",
      glow: "rgba(155, 175, 97, 0.2)",
      panel: "rgba(12, 16, 8, 0.92)",
      to: "#C4D37A",
    },
    trailer: {
      durationLabel: "1:00",
      description:
        "A 60-second branded live walkthrough: review today's plan, inspect exercise detail, move through routines and history, then return to the next training step.",
      captionsSrc: "/apps/fitness/trailer-captions.vtt",
      video: {
        src: "/apps/fitness/trailer.mp4",
        sha256: "31747F9B62A7D55E549FE0B15F8AE56840FBE172D0871027366097EED8AF982E",
        source:
          "July 20, 2026 60-second live production walkthrough using the dedicated sanitized Fitness QA account",
      },
      poster: {
        src: "/apps/fitness/trailer-poster.png",
        sha256: "D2228EDB36BBDA1EB1D32EA1EF8D643E1C18CEE5C7600CEC3D9B21E308223FDC",
        source: "July 20, 2026 60-second live production walkthrough poster derivative",
      },
    },
  },
  {
    name: "Mazer",
    slug: "mazer",
    availability: "live",
    category: "Games",
    status: "Available now",
    tagline: "Play an atmospheric maze or watch it unfold.",
    description:
      "Take control of a maze run, or switch to watch mode and let the atmosphere carry the screen.",
    detail: {
      headline: "Play the maze—or let it run.",
      stories: [
        {
          id: "current-play",
          eyebrow: "Playable now",
          title: "The maze stays at the center.",
          description:
            "The current game keeps the route, player position, score, rank, pause action, and movement control in one focused play surface.",
          media: [
            {
              src: "/apps/mazer/detail/current-play.webp",
              width: 444,
              height: 460,
              alt: "Current Mazer play screen with maze, score, rank, pause, and movement control",
              caption: "Current app · Play",
              sha256: "4C7C07D4BD4126C9A541F93B54D7A203291BB08FB497B03C2F013DB66268935A",
              source:
                "Purpose-built crop of the implemented Mazer current-core-runtime catalog captured at source commit 462030ac942e4ffecd442fe0ceeb22584dcda931",
            },
          ],
        },
        {
          id: "current-control",
          eyebrow: "Ways to enter",
          title: "Start simply. Tune only when you want to.",
          description:
            "The current menu keeps the decision short, while Options exposes the player guide and visual or control preferences without crowding the maze.",
          media: [
            {
              src: "/apps/mazer/detail/current-menu.webp",
              width: 444,
              height: 460,
              alt: "Current Mazer guest menu with maze preview and Login action",
              caption: "Current app · Guest menu",
              sha256: "9F484AF9301A942919DDA345A2B9AA8E59FEFA02F8821939FE3FDADE94DC912B",
              source:
                "Purpose-built crop of the implemented Mazer current-core-runtime catalog captured at source commit 462030ac942e4ffecd442fe0ceeb22584dcda931",
            },
            {
              src: "/apps/mazer/detail/current-options.webp",
              width: 444,
              height: 460,
              alt: "Current Mazer Options screen with player guide and display preferences",
              caption: "Current app · Options",
              sha256: "A553CF8D530029205F17C12C8E7A24E8ADB6DED2258BA7379729FFA9869887CD",
              source:
                "Purpose-built crop of the implemented Mazer current-core-runtime catalog captured at source commit 462030ac942e4ffecd442fe0ceeb22584dcda931",
            },
          ],
        },
      ],
      plannedDirection: {
        id: "precision-arcade",
        eyebrow: "Upcoming direction",
        statusLabel: "Preview · In development",
        title: "Precision Arcade is the planned visual language.",
        description:
          "This is a design direction—not the current game. It keeps maze play direct while exploring clearer topology, stronger score hierarchy, modern controls, and tighter feedback.",
        points: [
          "Retro arcade directness with modern clarity",
          "The maze and player state remain the visual priority",
          "Color communicates energy, information, reward, and danger",
        ],
        media: [
          {
            src: "/apps/mazer/detail/planned-precision-arcade.webp",
            width: 870,
            height: 578,
            alt: "Planned Mazer Precision Arcade concept board with topology, gameplay, and interface studies",
            caption: "Planned concept · Not current gameplay",
            sha256: "EBDA0E36667ADE6EB7217ADF48C0E3D93643F98C720082FD621CCE4D9D2D726A",
            source:
              "Purpose-built crop of the planned Precision Arcade direction catalog governed by visual-direction.md and explicitly not implemented",
          },
        ],
      },
      statusSummary:
        "Available now at its current product home. Fawxzzy opens Mazer there without copying game state into this site.",
    },
    origin: {
      current: "https://mazer.fawxzzy.com",
      plannedCanonical: "https://mazer.fawxzzy.com",
      preserveOnCutover: ["https://fawxzzy-mazer.vercel.app"],
    },
    icon: {
      src: "/apps/mazer/icon.png",
      sha256: "291B26222DE6287AD98E9D12FA6A364E9562DCFFBBE6CF134A628D9BFF462BF8",
      source:
        "Byte copy of Mazer public/icons/mazer-app-icon.png (the Mazer fox icon, 1024 px), Mazer main 815a50a4, December 30, 2026",
    },
    display: {
      icon: {
        src: "/apps/mazer/storefront-icon.webp",
        sha256: "81B95441459A5B02A7B471E9D659CFC369E39BDB8FF1E0A16EA5D71B9064B77D",
        source: "Responsive WebP derivative of the canonical Mazer icon for storefront display",
      },
      poster: {
        src: "/apps/mazer/storefront-poster.webp",
        sha256: "45AAF61D982F7FE144E021C958ECB40A5F98E5A97B2CD6D10D36C2CD389D40AC",
        source:
          "Responsive WebP derivative of the current Mazer production installed-app view captured from https://mazer.fawxzzy.com on August 21, 2026",
      },
    },
    latestUpdate: "Current gameplay preview",
    accent: {
      from: "#4A99A8",
      glow: "rgba(74, 153, 168, 0.2)",
      panel: "rgba(6, 15, 18, 0.92)",
      to: "#82D5DC",
    },
    trailer: {
      durationLabel: "0:25",
      description:
        "A 25-second current-gameplay preview showing the maze, player movement, and goal on the mobile play surface.",
      captionsSrc: "/apps/mazer/trailer-captions.vtt",
      video: {
        src: "/apps/mazer/trailer.mp4",
        sha256: "E8A17A70409527541229A4481933BCE2F91DB878B43F1DE47CCEA42EC4E1748C",
        source:
          "August 28, 2026 deterministic playback capture of the current Mazer production QA fixture at commit 6d9b78d7c144c2bca4a3843a6e9d4e3f83e745f6; no account or product data was used",
      },
      poster: {
        src: "/apps/mazer/trailer-poster.png",
        sha256: "0935FA738E49D2AE1E8BFAD496435641D42E01D2CE1C5A02C0409EF5BBFE4E60",
        source: "August 28, 2026 poster frame from the deterministic current-production Mazer QA capture",
      },
    },
  },
  {
    name: "Fawxzzy Finance",
    slug: "finance",
    availability: "live",
    category: "Finance",
    status: "Available now",
    tagline: "Know what is due, what is left, and what is set aside.",
    description:
      "Track bills, paychecks, and set-asides in one calm view. Installable, with your data kept private to your own Fawxzzy account.",
    detail: {
      headline: "Know what is due before it is due.",
      stories: [
        {
          id: "due",
          eyebrow: "What is due",
          title: "See what is due and what is left.",
          description:
            "Bills, paychecks, and set-asides sit on a calendar and a pay-cycle view, so the next due date and what remains are clear before the day arrives.",
          media: [],
        },
        {
          id: "set-aside",
          eyebrow: "Set-asides",
          title: "Set money aside and split it across accounts.",
          description:
            "Track set-asides, split them across your accounts, and review spending and a summary of the cycle, all in one place.",
          media: [],
        },
        {
          id: "device",
          eyebrow: "On your device",
          title: "Install it. Sign in with your Fawxzzy account.",
          description:
            "Finance installs to your home screen and signs in through your Fawxzzy account, so what you enter stays private to that account.",
          media: [],
        },
      ],
      statusSummary:
        "Available now at its current product home. Fawxzzy opens Finance there without copying your data into this site.",
    },
    origin: {
      current: "https://finance.fawxzzy.com",
      plannedCanonical: "https://finance.fawxzzy.com",
      preserveOnCutover: [],
    },
    icon: {
      src: "/apps/finance/icon.png",
      sha256: "2379A8110AAAA1AA961897C761FE4A45995DA47BF8AC446DA980E7F4E6FD42ED",
      source:
        "512 px rounded-tile PNG (real alpha) rendered from the pinned Fawxzzy Finance icon v2 (brand/source/fawxzzy-finance-icon-v2.png, sha256 f8f48ea6...8d92) by scripts/render-finance-icon.mjs; never upscaled",
    },
    display: {
      icon: {
        src: "/apps/finance/storefront-icon.webp",
        sha256: "2F8DBD66C7EB0C87A525581DD2E652F3233379371A1533E18DED4206C00DA425",
        source: "384 px WebP (lossy colour, lossless alpha) of the same pinned Finance icon v2 render for storefront display; scripts/render-finance-icon.mjs",
      },
    },
    latestUpdate: "Installable and kept on your device",
    accent: {
      from: "#B3ED37",
      glow: "rgba(179, 237, 55, 0.2)",
      panel: "rgba(12, 15, 9, 0.92)",
      to: "#BDF83C",
    },
  },
];

// Older games, listed on /apps under the apps (owner pick 2026-12-29, the "Apps page" layout).
// They are hosted on itch.io, not run by this site: no install claim, launch analytics or
// structured data. Each cover is a styled title tile (no cover art yet); facts match the resume
// game entries (Mazer Dec 2023-Mar 2024, Realm Blade Aug-Nov 2023, Hard Pill Jul-Sep 2022).
export type CatalogGame = {
  cover: { from: string; text: string; to: string };
  description: string;
  href: string;
  name: string;
  slug: string;
  summary: string;
};

export const games: readonly CatalogGame[] = [
  {
    slug: "mazer-ue5",
    name: "Mazer",
    summary: "Unreal Engine 5 · 2024",
    description: "The original third-person maze game, built in C++.",
    href: "https://clovercode.itch.io/mazer",
    cover: { from: "#0d2a33", to: "#061014", text: "#9fe3f2" },
  },
  {
    slug: "realm-blade",
    name: "Realm Blade",
    summary: "Unreal Engine · team of 5 · 2023",
    description: "A 3D roguelite with waves of enemies and loot.",
    href: "https://bigpapaergodzillas.itch.io/realm-blade",
    cover: { from: "#3a1420", to: "#12070a", text: "#ff9fb0" },
  },
  {
    slug: "hard-pill-to-swallow",
    name: "A Hard Pill to Swallow",
    summary: "Unity · team project · 2022",
    description: "A wave-based shooter with loot and locked doors.",
    href: "https://clovercode.itch.io/hard-pill-to-swallow",
    cover: { from: "#2d2a10", to: "#0d0c05", text: "#ffe58a" },
  },
];

// The one developer tool on /apps, under the games (owner pick 2026-12-29). The repository is
// public and MIT-licensed, so "free and open source" is true.
export const developerTool = {
  label: "For developers",
  name: "Playbook",
  description:
    "A command-line tool that checks repositories and verifies code changes. Free and open source.",
  href: "https://github.com/fawxzzy/playbook",
  linkLabel: "View on GitHub",
} as const;
