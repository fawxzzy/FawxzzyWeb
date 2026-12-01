import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  portfolioContact,
  portfolioDescription,
  portfolioEducation,
  portfolioEmail,
  portfolioExperience,
  portfolioGames,
  portfolioPerson,
  portfolioProjects,
  portfolioResume,
  portfolioSkills,
  proofAsOf,
} from "../../src/data/portfolio";

// Every string the portfolio home can render, flattened, for the copy-truth checks.
function allPortfolioCopy() {
  const entries = [...portfolioProjects, ...portfolioGames];
  return [
    ...Object.values(portfolioPerson),
    portfolioDescription,
    portfolioResume.label,
    portfolioContact.email,
    portfolioContact.github.label,
    portfolioContact.linkedin.label,
    ...entries.flatMap((entry) => [
      entry.name,
      entry.descriptor,
      entry.dates,
      entry.stack,
      ...entry.bullets,
      ...entry.proof,
      ...entry.links.map((link) => link.label),
    ]),
    ...portfolioExperience.flatMap((role) => [
      role.organization,
      role.title,
      role.dates,
      role.location ?? "",
      ...role.bullets,
    ]),
    portfolioEducation.degree,
    portfolioEducation.school,
    portfolioEducation.dates,
    portfolioEducation.coursework,
    ...Object.values(portfolioEducation.training),
    ...portfolioEducation.certifications,
    ...portfolioEducation.honors,
    ...portfolioSkills.flat(),
  ];
}

// The resume truth record's do-not-use list (plus the owner's 2026-11-30 additions).
const doNotUse: readonly [RegExp, string][] = [
  [/perforce/i, "Perforce"],
  [/unreal engine 4|\bUE4\b/i, "Unreal Engine 4"],
  [/neural network/i, "neural networking"],
  [/sock-?it/i, "Sock-It game jam"],
  [/barista/i, "barista years"],
  [/public relations/i, "Public Relations Representative"],
  [/\bFIU\b/, "FIU simulation event"],
  [/\b(NHS|BCAMSC|NSCS)\b/, "honor societies"],
  [/\bGPA\b/i, "GPA"],
  [/capstone/i, "capstone claims"],
  [/visuali[sz]ation/i, "visualization claims"],
  [/pulse gates?/i, "Mazer hazards: Pulse Gates"],
  [/\bsentr(y|ies)\b/i, "Mazer hazards: Sentries"],
  [/\bhunters?\b/i, "Mazer hazards: Hunters"],
  [/docker/i, "Docker"],
  [/kubernetes|\bk8s\b/i, "Kubernetes"],
  [/\bAWS\b|amazon web services/i, "AWS"],
  [/\bazure\b/i, "Azure"],
  [/hibernate/i, "Hibernate"],
  [/\bJPA\b/, "JPA"],
  [/\busers?\b/i, "user counts"],
  [/\borganic\b/i, "organic accounts"],
  [/public accounts?/i, "public accounts"],
  [/nat-?1/i, "Nat-1 Games"],
  [/labyrinth/i, "LabyrinthGame"],
  [/mazer mobile/i, "Mazer Mobile"],
  [/banking/i, "Banking System"],
  [/\b(sole|solely|single-handedly)\b/i, "sole-ownership claims"],
  [/tiktok/i, "TikTok (removed site-wide 2026-11-13)"],
  [/\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/, "a phone number"],
  // MASTER_RECORD.md truth rule: no employer product names, ticket keys, MR numbers or work email.
  // The record names the categories, not a list, so these are Vertafore's public product names.
  [
    /\b(AMS ?360|Sagitta|ImageRight|QQ ?Catalyst|Sircon|PL Rating|BenefitPoint|MGA Systems|WorkSmart|RiskMatch|AgencyOne|Agency Platform|Producer Manager|Surefyre)\b/i,
    "an employer product name",
  ],
  // FEMA Independent Study course codes (IS-100, IS-321, ...) are certificate titles, not tickets.
  [/\b(?!IS-\d{3}\b)[A-Z][A-Z0-9]+-\d+\b/, "a ticket key"],
  [/(?:^|\s)!\d+\b|\bMRs? ?#?\d+\b/i, "a merge-request number"],
  [/@vertafore\b|\bvertafore\.com\b/i, "a work email address"],
];

// MASTER_RECORD.md: no "led", "owned" or "sole" for a teammate's work. Each allowed use is pinned
// by its exact full text, so any new use anywhere fails until it is reviewed and listed here.
const ownershipWords = /\b(led|lead|leads|leading|owned|owns|sole|solely|single-handedly)\b/i;
const allowedOwnershipLines: readonly string[] = [
  // AmeriCorps FEMA Corps, the member's own working groups (verbatim from the bullet bank).
  "Presented 44 data-metric graphs to stakeholders, drafted 2 leadership reports on a field-office to recovery-office transition and led working groups.",
];

test("portfolio copy avoids every do-not-use claim", () => {
  const copy = allPortfolioCopy();
  expect(copy.length).toBeGreaterThan(100);

  for (const text of copy) {
    for (const [pattern, label] of doNotUse) {
      expect(pattern.test(text), `"${text}" uses ${label}`).toBe(false);
    }
  }
});

test("the do-not-use patterns catch the record's banned forms", () => {
  const caught = (text: string) => doNotUse.some(([pattern]) => pattern.test(text));
  for (const bad of [
    "Fixed a defect in AMS360 renewals.",
    "Closed CXP-1234 in one sprint.",
    "Shipped the fix in MR !482.",
    "Reach me at zach.redfield@vertafore.com.",
  ]) {
    expect(caught(bad), `"${bad}" must fail the copy check`).toBe(true);
  }
  expect(caught("IS-100, IS-200, IS-700 and IS-800, FEMA Emergency Management Institute (Feb 2024)")).toBe(false);
});

test("led, owned and sole appear only in reviewed lines", () => {
  const copy = allPortfolioCopy();
  const flagged = copy.filter((text) => ownershipWords.test(text));
  expect(flagged).toEqual([...allowedOwnershipLines]);
  for (const bad of ["Led the migration.", "Owned the release train.", "Sole developer of the service."]) {
    expect(ownershipWords.test(bad), `"${bad}" must fail the ownership check`).toBe(true);
  }
});

// MASTER_RECORD.md: Python in the past tense only ("have written Python", never "I write Python").
// A Python line passes only as a dated certificate, the labelled skills entry, or a sentence that
// opens with a past-tense verb that is not a bare tool claim; no present tense or bare use anywhere.
const pythonPresentOrBare =
  /\b(?:I\s+)?(?:write|writes|writing|use|uses|using|used|code|codes|coding|know|knows|script|scripts|scripting|develop|develops|developing)\s+(?:in\s+|with\s+)?Python\b|\bPython\s+(?:developer|engineer|programmer)\b/i;
const pythonPastOpening = /^(?!Used\b)(?:[A-Z][a-z]+ed|Built|Wrote|Ran|Made|Taught)\b/;
function pythonLineIsPastTense(text: string) {
  const datedCertificate = portfolioEducation.certifications.includes(text as never) && /\(\w{3} \d{4}\)$/.test(text);
  const labelledPast = text.includes("Python (prior projects)");
  if (datedCertificate) return true;
  if (pythonPresentOrBare.test(text)) return false;
  return labelledPast || pythonPastOpening.test(text);
}

test("Python appears only in the past tense", () => {
  const pythonLines = allPortfolioCopy().filter((text) => /python/i.test(text));
  // Guard against a vacuous pass: the record mentions Python in several places.
  expect(pythonLines.length).toBeGreaterThanOrEqual(4);

  for (const text of pythonLines) {
    expect(pythonLineIsPastTense(text), `"${text}" must present Python in the past tense`).toBe(true);
  }
  for (const bad of ["Used Python", "Write Python", "I write Python", "Uses Python for tooling.", "Python developer"]) {
    expect(pythonLineIsPastTense(bad), `"${bad}" must fail the past-tense check`).toBe(false);
  }
});

test("account claims stay within the two approved phrasings", () => {
  const copy = allPortfolioCopy();
  const countedPeople =
    /\d[\d,]*\+?\s+(?:registered\s+|active\s+|monthly\s+)?(?:accounts?|players?|members?|customers?|sign-?ups?|downloads?|installs?)\b/gi;
  const figures = copy.flatMap((text) => text.match(countedPeople) ?? []);

  expect(figures.sort()).toEqual(["20+ players", "80+ registered accounts"]);
  expect(copy.some((text) => text.includes("(80+ registered accounts)"))).toBe(true);
  expect(copy.some((text) => text.includes("20+ players with saved progression"))).toBe(true);

  // Fitness carries no account or usage figure at all.
  const fitness = portfolioProjects.find((project) => project.id === "fitness");
  expect(fitness).toBeDefined();
  for (const text of [...(fitness?.bullets ?? []), ...(fitness?.proof ?? [])]) {
    expect(text.match(countedPeople), `Fitness usage figure in "${text}"`).toBeNull();
  }
});

test("contact reads one email constant and only declared profile links", async () => {
  // One constant feeds the Contact section and the Person JSON-LD, so switching the address is a
  // one-line change in src/data/portfolio.ts (the render test checks both outputs use it).
  expect(portfolioContact.email).toBe(portfolioEmail);
  expect(portfolioEmail).toMatch(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i);
  expect(portfolioEmail).not.toMatch(/vertafore/i);
  const page = await readFile(resolve(process.cwd(), "src", "app", "page.tsx"), "utf8");
  expect(page).toContain("email: portfolioContact.email");
  expect(page).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i);
  expect(portfolioContact.linkedin.href).toBe("https://www.linkedin.com/in/zachariahredfield/");
  expect(portfolioContact.github.href).toBe("https://github.com/fawxzzy");
  // No resume file ships until the owner publishes one.
  expect(portfolioResume.href).toBeNull();
});

test("proof chips carry one measurement date and projects run newest first", () => {
  expect(proofAsOf.dateTime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(portfolioProjects.some((project) => project.proof.length > 0)).toBe(true);

  const monthIndex = (dates: string) => {
    const [month, year] = dates.split("-")[0].trim().split(" ");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return Number(year) * 12 + months.indexOf(month);
  };
  for (const list of [portfolioProjects, portfolioGames]) {
    const starts = list.map((entry) => monthIndex(entry.dates));
    expect(starts.every((start) => Number.isFinite(start) && start > 0)).toBe(true);
    expect([...starts].sort((a, b) => b - a)).toEqual(starts);
  }
});

test("the portfolio home renders the dossier in order with working anchors", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(portfolioPerson.name);
  await expect(page.locator(".portfolio-hero__title")).toHaveText(portfolioPerson.title);
  await expect(page.locator(".portfolio-hero")).toContainText(portfolioPerson.location);

  const sectionIds = await page
    .locator(".portfolio-dossier > section")
    .evaluateAll((sections) => sections.map((section) => section.id));
  expect(sectionIds).toEqual(["projects", "games", "experience", "education", "skills", "contact"]);

  const hero = page.locator(".portfolio-hero__actions");
  await expect(hero.getByRole("link")).toHaveText(["View projects", "LinkedIn", "GitHub", "Contact"]);
  await expect(hero.getByRole("link", { name: "View projects" })).toHaveAttribute("href", "#projects");
  await expect(hero.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "#contact");
  await expect(page.locator("[data-portfolio-resume]")).toHaveCount(0);

  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  await expect(primaryNav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await expect(page.locator(".portfolio-timeline").first().locator(":scope > li h3")).toHaveText(
    portfolioProjects.map((project) => project.name),
  );
  await expect(page.locator('main a[href^="mailto:"]')).toHaveCount(1);
  await expect(page.locator(`a[href="mailto:${portfolioEmail}"]`)).toHaveCount(1);
  await expect(page.locator("#contact")).toContainText(portfolioEmail);
  await expect(page.locator("time").first()).toHaveAttribute("datetime", proofAsOf.dateTime);

  // External destinations are only the declared contact and project links.
  const external = await page
    .locator('main a[href^="http"]')
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))].sort());
  const declared = [
    portfolioContact.github.href,
    portfolioContact.linkedin.href,
    "https://account.fawxzzy.com/account",
    ...[...portfolioProjects, ...portfolioGames].flatMap((entry) =>
      entry.links.map((link) => link.href).filter((href) => href.startsWith("http")),
    ),
  ];
  expect(external.every((href) => href && declared.includes(href))).toBe(true);

  const graph = JSON.parse(
    (await page.locator("#fawxzzy-person-structured-data").textContent()) ?? "{}",
  );
  const person = graph["@graph"].find((entry: { "@type": string }) => entry["@type"] === "Person");
  expect(person.name).toBe(portfolioPerson.name);
  expect(person.jobTitle).toBe("Software Engineer");
  expect(person.sameAs).toEqual([portfolioContact.linkedin.href, portfolioContact.github.href]);
  expect(person.email).toBe(`mailto:${portfolioEmail}`);
});

test("the portfolio home fits small phones with full-size touch targets", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");

    const geometry = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
      smallTargets: [...document.querySelectorAll<HTMLElement>(".portfolio-dossier a")]
        .map((link) => ({ text: link.textContent?.trim(), rect: link.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width > 0 && rect.height < 44)
        .map(({ text, rect }) => `${text} ${Math.round(rect.width)}x${Math.round(rect.height)}`),
    }));

    expect(geometry.scrollWidth, `overflow at ${width}px`).toBeLessThanOrEqual(geometry.clientWidth);
    expect(geometry.smallTargets, `touch targets at ${width}px`).toEqual([]);
  }

  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations).toEqual([]);
});
