// Portfolio home (`/`) content: the single source of truth for every claim on the page.
//
// Truth rules (owner decision 2026-11-30):
// - Every bullet, stack line, summary and skill line is copied verbatim from the owner's resume
//   bullet bank (`Resume/_tools/masters/gen_specs.py`; ids in the trailing comments). Never retype,
//   reword or "improve" a claim here; change the bank first. One documented exception: mz2 uses the
//   MASTER_RECORD.md wording (see its comment).
// - A proof chip is a figure re-measured in its repository on `proofAsOf`; a figure that cannot be
//   re-measured is dropped, not carried over.
// - Account counts are limited to the two approved phrasings inside the web1 and mz3 bullets.
//   Fitness carries no account or usage claim.
// - `tests/e2e/portfolio.spec.ts` fails on the do-not-use words and on present-tense Python.

export type PortfolioLink = {
  href: string;
  label: string;
};

export type PortfolioProject = {
  bullets: readonly string[];
  dates: string;
  descriptor: string;
  id: string;
  links: readonly PortfolioLink[];
  name: string;
  proof: readonly string[];
  stack: string;
};

export type PortfolioRole = {
  bullets: readonly string[];
  dates: string;
  id: string;
  location: string | null;
  organization: string;
  title: string;
};

// Date the proof chips were re-measured (git ls-tree on each origin/main, merged-PR search).
export const proofAsOf = { dateTime: "2026-11-30", label: "Nov 30, 2026" } as const;

export const portfolioPerson = {
  name: "Zachariah Redfield",
  title: "Software Engineer",
  location: "Relocating to San Diego, CA (open to remote)",
  // SUM_SW, verbatim.
  summary:
    "Software engineer with 18 months on an enterprise insurance-licensing platform (Java and Spring Boot microservices, Oracle PL/SQL, Kafka, Angular). Ships production batch jobs, data fixes and full-stack changes on an Agile team, root-causes cross-system defects and proves changes with unit, integration and end-to-end tests. Builds and runs four personal products with CI, tested database migrations and AI-assisted delivery. Earlier: FEMA Corps data and GIS work and a B.S. in Game Development.",
} as const;

// The public resume file waits for the rebuilt, reviewed cut. While `href` is null the Resume
// button is not rendered and no PDF ships in `public/`.
export const portfolioResume: { href: string | null; label: string } = {
  href: null,
  label: "Resume",
};

// The portfolio home's career address (Zac, 2026-12-08): it feeds the home page's Contact
// section and the Person JSON-LD on that same page (via `portfolioContact.email`) and nothing
// else. Every legal policy, Help and product-support surface keeps `fawxzzy@gmail.com`
// (src/config/legal.ts). Switching the portfolio address is a one-line change here.
export const portfolioEmail = "zjhredfield@icloud.com";

export const portfolioContact = {
  email: portfolioEmail,
  github: { href: "https://github.com/fawxzzy", label: "GitHub" },
  linkedin: { href: "https://www.linkedin.com/in/zachariahredfield/", label: "LinkedIn" },
} as const;

// Newest first by start date.
export const portfolioProjects: readonly PortfolioProject[] = [
  {
    id: "fawxzzy-web",
    name: "Fawxzzy Web",
    descriptor: "App Catalog Website",
    dates: "Apr 2026-Present",
    stack: "Next.js 16 · TypeScript · Playwright · Vercel",
    links: [{ href: "/apps", label: "Open the apps" }],
    bullets: [
      // web1
      "Launched fawxzzy.com in Next.js 16 and TypeScript: an app catalog with install guides and launch links, plus product-account sign-in, password reset and account pages (80+ registered accounts).",
      // web2
      "Ran 234 pull requests through a verify suite (lint, static export, route smoke checks, accessibility, responsive layout; 49 test files).",
      // web3
      "Captured Playwright screenshots of every page on four emulated targets: desktop Chromium and WebKit, iPhone 14 and Pixel 7 profiles.",
    ],
    proof: ["234 merged PRs", "49 test files", "4 Playwright targets"],
  },
  {
    id: "mazer-web",
    name: "Mazer (Web)",
    descriptor: "Browser Maze Game",
    dates: "Apr 2026-Present",
    stack: "TypeScript · Phaser 3 · Supabase · Vitest · Playwright",
    links: [{ href: "https://mazer.fawxzzy.com", label: "Play Mazer" }],
    bullets: [
      // mz1
      "Ported an Unreal Engine maze game to TypeScript and Phaser 3 for browsers, with seeded generation and a belief-graph explorer agent.",
      // mz2: the ONE documented verbatim exception. The bank reads `each level's end tile`, which
      // overstates (79 of 90 levels lock between L10 and L99; every level locks from L100), so this
      // line uses the owner-approved wording in Resume/01_Masters/MASTER_RECORD.md (answer 6) verbatim.
      "Launched an endless mode: collect shards to unlock the end tile, from level 10.",
      // mz3
      "Added OAuth 2.0 (PKCE) account sign-in with JWT claim checks, plus Supabase progression and game-mode leaderboard RPCs; 20+ players with saved progression.",
      // mz4
      "Covered maze generation, agent behavior and architecture rules with 510 test files (Vitest, Playwright), including soak tests.",
    ],
    proof: ["733 merged PRs", "2,272 commits", "22 Supabase migrations", "5 CI workflows"],
  },
  {
    id: "playbook",
    name: "Playbook",
    descriptor: "Developer CLI",
    dates: "Mar 2026-Present",
    stack: "TypeScript · Node.js · GitHub Actions",
    links: [{ href: "https://github.com/fawxzzy/playbook", label: "Source on GitHub" }],
    bullets: [
      // pb1
      "Wrote and released a TypeScript CLI to analyze repositories, enforce policy checks and verify code changes; its plan-apply-verify loop gates every Fitness change.",
      // pb3
      "Set up a profile-driven Claude Code workflow for personal products (task workers, independent reviewers, batched board updates, a deploy-rate queue) with 340+ test cases.",
      // pb4
      "Kept a human in the loop: every AI-generated change gets a human sign-off before it ships.",
    ],
    proof: [
      "10 tagged releases (v0.1.3 to v0.79.0)",
      "MIT license",
      "381 test files",
      "14 CI workflows",
      "75 merged PRs",
    ],
  },
  {
    id: "fitness",
    name: "Fawxzzy Fitness",
    descriptor: "Workout-Tracking PWA",
    dates: "Feb 2026-Present",
    stack: "Next.js · TypeScript · Supabase · PostgreSQL",
    links: [{ href: "https://fitness.fawxzzy.com", label: "Open Fitness" }],
    bullets: [
      // ft1
      "Built a workout-tracking PWA in Next.js and TypeScript: routines, workout sessions, history, an exercise library and progression review, installable from a browser.",
      // ft2
      "Engineered a staged workout-planning engine (selection, ranking, session allocation, prescription) with contract tests in CI for each of its 10 stages.",
      // ft3
      "Maintained 108 Supabase migrations with row-level security (106 policies), replayed in CI on PGlite and a real Postgres container.",
      // ft4
      "Shipped 313 pull requests gated by 17 CI workflows and 501 test files, plus account sign-up, sign-in and password-reset flows.",
    ],
    proof: ["108 migrations", "106 RLS policies", "501 test files", "17 CI workflows", "313 merged PRs"],
  },
  {
    id: "portfolio",
    name: "Portfolio Website",
    descriptor: "Full-Stack Web App",
    dates: "Sep 2024-Oct 2024",
    stack: "JavaScript · HTML · CSS · Node.js · Express · MongoDB",
    links: [],
    bullets: [
      // po1
      "Crafted a responsive portfolio site in HTML, CSS and JavaScript with a light/dark theme toggle and a mobile stylesheet.",
      // po2
      "Coded a Node.js/Express contact-form backend storing messages in MongoDB (Mongoose), rejecting incomplete submissions and setting Helmet security headers and a CORS allowlist.",
      // po3
      "Showcased game and web projects with write-ups, skills and an itch.io portfolio link across 168 commits.",
    ],
    proof: [],
  },
];

// Game projects, newest first. Space Game is role and stack only (no specific-system claim).
export const portfolioGames: readonly PortfolioProject[] = [
  {
    id: "mazer-ue5",
    name: "Mazer (Unreal Engine 5)",
    descriptor: "Procedural Maze Game",
    dates: "Dec 2023-Mar 2024",
    stack: "Unreal Engine 5.2 · C++ · UMG · Blueprints",
    links: [{ href: "https://clovercode.itch.io/mazer", label: "itch.io" }],
    bullets: [
      // ue1
      "Authored about 3,450 lines of C++ for a third-person maze game: a grid-based generator carving a new layout every run with backtracking, checkpoints and shortcuts.",
      // ue2
      "Devised an AI player solving each level by neighbor-tile search with backtracking, powering a main-menu demo and a watch mode.",
      // ue3
      "Created camera, HUD, pause and options menus as C++ UMG widgets on Game Instance, Game Mode and Game State classes.",
      // ue4
      "Packaged a playable Windows build (a 216,699,560-byte installer, March 2024) and fixed bugs from QA testing.",
    ],
    proof: [],
  },
  {
    id: "realm-blade",
    name: "Realm Blade",
    descriptor: "3D Roguelite",
    dates: "Aug 2023-Nov 2023",
    stack: "Unreal Engine · team of 5",
    links: [{ href: "https://bigpapaergodzillas.itch.io/realm-blade", label: "itch.io" }],
    bullets: [
      // rb1
      "Programmed progression and reward systems and level-to-level transitions for a five-person team's 3D roguelite.",
      // rb2
      "Scripted enemy spawning with optional spawn locations, holding framerate steady as waves arrived.",
      // rb3
      "Designed a themed level and its loot placement, and contributed visual effects.",
      // rb4
      "Tested builds through QA with team artists, designers and programmers.",
    ],
    proof: [],
  },
  {
    id: "space-game",
    name: "A Hard Pill to Swallow... but in Space",
    descriptor: "Space Shooter",
    dates: "Mar 2023",
    stack: "C++ · Vulkan · CMake · Gateware · team of 5",
    links: [],
    bullets: [
      // sg1
      "Served as gameplay programmer on a five-person Full Sail team building a space shooter in C++ with a Vulkan renderer.",
      // sg2
      "Finished the team's gold build in March 2023: three levels of enemy ships and asteroid fields, a charged shot, music and sound effects.",
    ],
    proof: [],
  },
  {
    id: "hard-pill",
    name: "A Hard Pill to Swallow",
    descriptor: "Wave-Based Shooter",
    dates: "Jul 2022-Sep 2022",
    stack: "Unity · C# · team project",
    links: [{ href: "https://clovercode.itch.io/hard-pill-to-swallow", label: "itch.io" }],
    bullets: [
      // hp1
      "Coded dynamic spawning of enemies and objects for a wave-based Unity shooter while keeping framerate consistent.",
      // hp2
      "Delivered randomized loot spawns, item drops with animations and interactable objects resetting each round.",
      // hp3
      "Engineered a load screen and a Game Manager linking game systems and environment changes between levels.",
      // hp4
      "Laid out a themed level with hidden loot and key-locked doors, and tracked bugs through QA testing.",
    ],
    proof: [],
  },
];

export const portfolioExperience: readonly PortfolioRole[] = [
  {
    id: "vertafore",
    organization: "Vertafore",
    title: "Software Engineer I",
    dates: "May 2025-Present",
    location: "Lansing, Michigan | Hybrid",
    bullets: [
      // batch
      "Shipped a scheduled production batch job to find associations by look-back window, inactivate qualifications and publish Kafka events for history logging and emails.",
      // toggle
      "Implemented a per-request feature toggle for a payment service: a strategy interface, two implementations and seven per-environment configurations (657-test suite, 100% line coverage on six classes).",
      // ein
      "Fixed matching for agencies sharing an EIN: narrowed an Oracle PL/SQL lookup by license number, introduced a Liquibase migration and mapped a new field in 12 state blocks.",
      // activity
      "Drove activity-record stories as story owner: an email sent from a documents page now creates an activity record, across a product application and a shared Spring Boot service.",
      // crash
      "Corrected a ticket's wrong root cause on two admin pages (a null status code blanked each page), found three more crash sites and repaired every one in five Angular changes.",
      // wsl
      "Unblocked Windows local development: traced a silent database-connectivity failure from WSL2 containers and ruled out allowlist, firewall and credential theories by testing each one.",
      // mrs
      "Landed 70 merge requests through code review across 11 repositories (50 in product repositories, 22 of those Angular) on two-week Agile releases, and reviewed teammates' changes.",
      // market
      "Delivered 20 accepted merge requests to Vertafore's internal Claude Code marketplace: a ticket-workflow orchestrator, knowledge-extraction and self-healing plugins, and a regression-blindspot check.",
    ],
  },
  {
    id: "full-sail-contract",
    organization: "Full Sail University",
    title: "Software Engineer (Contract)",
    dates: "Mar 2025-May 2025",
    location: null,
    bullets: [
      // fs1
      "Programmed scheduling and utilization rules in Python for a university system planning staff and student schedules.",
      // fs2
      "Developed Excel-based processing of schedule data for this system.",
      // fs3
      "Implemented a staff review, modification and approval process for schedules.",
    ],
  },
  {
    id: "fema-corps",
    organization: "AmeriCorps NCCC FEMA Corps",
    title: "Corps Member",
    dates: "Feb 2024-Nov 2024",
    location:
      "Vicksburg, Mississippi campus | Deployed to Santa Fe, New Mexico and to Lake Mary and Tallahassee, Florida",
    bullets: [
      // py
      "Automated CSV-to-ArcGIS Pro data preparation in Python (eight hours to five minutes) as a one-click tool used daily by two GIS analysts.",
      // bi
      "Analyzed 5,000+ data points across 8 disaster-recovery missions and produced Power BI dashboards for FEMA decision-makers.",
      // tracker
      "Created an Excel hiring tracker for the Deputy Federal Coordinating Officer and ran spreadsheet analytics for three disasters at the Florida Recovery Office (Jun-Aug 2024).",
      // graphs
      "Presented 44 data-metric graphs to stakeholders, drafted 2 leadership reports on a field-office to recovery-office transition and led working groups.",
      // dsa
      "Canvassed door to door with a Disaster Survivor Assistance team reaching 3,756 homes, completing 65 survivor registrations and making 280 referrals (Tallahassee, Jul 2024).",
      // dash
      "Assembled Excel dashboards from claims-system reports for leadership meetings and news releases at a wildfire claims office (Santa Fe, Mar-May 2024).",
      // map
      "Mapped 120+ wildfire-affected areas in Google Earth Pro and prepared weekly reports, a fact sheet and After Action Reports.",
      // atl
      "Served as Assistant Team Leader and physical-training coordinator, giving performance feedback and resolving team conflicts.",
    ],
  },
];

export const portfolioEducation = {
  degree: "Bachelor of Science in Game Development (B.S.)",
  school: "Full Sail University",
  // Start month from the transcript (5/3/2021), confirmed by the owner 2026-11-30; graduated Nov 2023.
  dates: "May 2021-Nov 2023",
  // COURSEWORK, verbatim.
  coursework:
    "Coursework: Data Structures and Algorithms, Software Architecture, Software Engineering, Systems Programming, Artificial Intelligence, Computer Graphics, Software Integration, Engine Development.",
  training: {
    name: "Black Belt Full Stack Software Engineering Training",
    note: "Completed alongside AmeriCorps NCCC FEMA Corps service",
    dates: "Apr 2024-Jan 2025",
    // TRAIN_B_CUT, verbatim.
    summary: "Completed a six-month program in algorithms, data structures, SQL, Linux, Java and Python.",
  },
  // CERTS, verbatim, newest first.
  certifications: [
    "Practical Test-Driven Development for Java Programmers, LinkedIn Learning (Nov 2025)",
    "Learning Java 17, LinkedIn Learning (Oct 2025)",
    "Build with AI: Beyond Pair Programming with AI, LinkedIn Learning (Aug 2025)",
    "The Complete SQL Masterclass 2024, Udemy (Oct 2024)",
    "Data Structures and Algorithms In-Depth using Python, Udemy (Sep 2024)",
    "Linux Mastery, Udemy (Aug 2024)",
    "Algorithms on Graphs, UC San Diego on Coursera (Jun 2024)",
    "Algorithms on Strings, UC San Diego on Coursera (Jun 2024)",
    "Algorithmic Toolbox, UC San Diego on Coursera (May 2024)",
    "Data Structures, UC San Diego on Coursera (May 2024)",
    "Introduction to Python, University of Pennsylvania on Coursera (May 2024)",
    "Disaster Survivor Assistance Training, FEMA (May 2024)",
    "Programming in Java: A Hands-on Introduction specialization, Codio (Apr 2024)",
    "IS-321, FEMA Emergency Management Institute (Apr 2024)",
    "IS-100, IS-200, IS-700 and IS-800, FEMA Emergency Management Institute (Feb 2024)",
  ],
  // HONORS, verbatim.
  honors: [
    "FEMA Certificate of Appreciation, Florida Recovery Office (Aug 2024)",
    "FEMA Certificate of Appreciation, Hermit's Peak/Calf Canyon Claims Office (May 2024)",
  ],
} as const;

// SKILLS_SW, verbatim (label, then list).
export const portfolioSkills: readonly (readonly [string, string])[] = [
  ["Languages", "Java, SQL, TypeScript, JavaScript, HTML, CSS; Python (prior projects); C++ and C# (game projects and coursework)"],
  ["Frameworks & Web", "Spring Boot, REST APIs, Microservices, Kafka, Angular, React, Next.js, Node.js, Express, OAuth 2.0, JWT, Struts/JSP"],
  ["Data", "Oracle PL/SQL, Liquibase, PostgreSQL, Supabase (row-level security, RPCs), MongoDB, SQLite"],
  ["Testing & Quality", "JUnit, Jasmine/Karma, Vitest, Playwright, Unit, Integration and End-to-End Testing, Contract Tests, JaCoCo, SonarQube"],
  ["CI/CD & Tools", "Git, SVN, GitLab CI, GitHub Actions, Bamboo, Maven, Jira, Confluence, Crucible, PowerShell, Bash, Vercel"],
  ["Environments", "Podman and WSL2 (environment debugging), Chef (data bags), WebLogic, Kibana (log reading)"],
  ["AI-Assisted Engineering", "Claude Code (custom skills, agents, MCP servers), OpenAI Codex, Developer Tooling"],
  ["GIS & Analytics", "ArcGIS Pro, ArcGIS Survey123, Google Earth Pro, Power BI, Excel (analytics, dashboards, trackers)"],
  ["Game Development", "Unreal Engine 5 (C++, Blueprints), Unity (C#), Gameplay Programming, Procedural Generation, Game AI, Level Design"],
  ["Practices", "Object-Oriented Programming (OOP), Agile/Scrum, Code Reviews, Code Refactoring, Root-Cause Analysis, Documentation"],
];

// Search/social description: name and title, then the third SUM_SW sentence verbatim.
export const portfolioDescription = `${portfolioPerson.name}, ${portfolioPerson.title}. Builds and runs four personal products with CI, tested database migrations and AI-assisted delivery.`;
