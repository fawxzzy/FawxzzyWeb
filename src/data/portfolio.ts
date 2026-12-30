// Personal copy for the home page (`/`, the short bio in `portfolioBio`) and the About page
// (`/about`, every resume claim). The apps and games live on `/apps` (src/data/apps.ts). Owner
// decision 2026-12-29: no email and no personal location line on any public page.
//
// Truth rules (owner decision 2026-11-30):
// - Every bullet, summary and skill line is copied verbatim from the owner's resume bullet bank
//   (`Resume/_tools/masters/gen_specs.py`; ids in the trailing comments). Never retype, reword or
//   "improve" a claim here; change the bank first.
// - Dates follow the owner's corrections (2026-12-29): Vertafore from Jun 2025, the Full Sail
//   contract Apr 2024-May 2024.
// - `tests/e2e/portfolio.spec.ts` fails on the do-not-use words, on present-tense Python and on any
//   email or personal location line; `tests/site-nav-home.test.mjs` (email) and
//   `tests/site-content-location.test.mjs` (location) hold the same rules over the source.

export type PortfolioLink = {
  href: string;
  label: string;
};

export type PortfolioRole = {
  bullets: readonly string[];
  dates: string;
  id: string;
  location: string | null;
  organization: string;
  title: string;
};

export const portfolioPerson = {
  name: "Zachariah Redfield",
  title: "Software Engineer",
  // SUM_SW, verbatim.
  summary:
    "Software engineer with 18 months on an enterprise insurance-licensing platform (Java and Spring Boot microservices, Oracle PL/SQL, Kafka, Angular). Ships production batch jobs, data fixes and full-stack changes on an Agile team, root-causes cross-system defects and proves changes with unit, integration and end-to-end tests. Builds and runs four personal products with CI, tested database migrations and AI-assisted delivery. Earlier: FEMA Corps data and GIS work and a B.S. in Game Development.",
} as const;

// Home page copy, verbatim from the owner's pick (the "Bio home" layout, 2026-12-29). Not a resume
// claim: change it only with the owner.
export const portfolioBio = {
  headline: "Hey, I make apps and games.",
  byline: "Zachariah Redfield · Fawxzzy",
  lines: [
    "I'm a software engineer by day. The rest of the time I build my own apps and games, and I run every one of them myself.",
    "Right now that's a workout tracker, a maze game you can play or just watch, and a bills app on the way.",
  ],
} as const;

// The public resume file waits for the rebuilt, reviewed cut. While `href` is null the Resume
// button is not rendered and no PDF ships in `public/`.
export const portfolioResume: { href: string | null; label: string } = {
  href: null,
  label: "Resume",
};

// Public profile links. No email address is published on the home or About pages (owner decision
// 2026-12-29); legal, Help and product-support surfaces keep their own address in
// src/config/legal.ts.
export const portfolioContact = {
  github: { href: "https://github.com/fawxzzy", label: "GitHub" },
  linkedin: { href: "https://www.linkedin.com/in/zachariahredfield/", label: "LinkedIn" },
} as const;

export const portfolioExperience: readonly PortfolioRole[] = [
  {
    id: "vertafore",
    organization: "Vertafore",
    title: "Software Engineer I",
    dates: "Jun 2025-Present",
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
    dates: "Apr 2024-May 2024",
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
