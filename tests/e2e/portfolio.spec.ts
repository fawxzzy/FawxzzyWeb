import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  portfolioContact,
  portfolioDescription,
  portfolioEducation,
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

test("Python appears only in the past tense", () => {
  const pythonLines = allPortfolioCopy().filter((text) => /python/i.test(text));
  // Guard against a vacuous pass: the record mentions Python in several places.
  expect(pythonLines.length).toBeGreaterThanOrEqual(4);

  for (const text of pythonLines) {
    const pastTenseClaim = /^[A-Z][a-z]+ed\b/.test(text);
    const labelledPast = text.includes("Python (prior projects)");
    // A certificate title with its completion date, e.g. "Introduction to Python, ... (May 2024)".
    const datedCertificate = portfolioEducation.certifications.includes(text as never);
    expect(
      pastTenseClaim || labelledPast || datedCertificate,
      `"${text}" must present Python in the past tense`,
    ).toBe(true);
    if (!datedCertificate) {
      expect(text, `"${text}" must not claim present-tense Python`).not.toMatch(
        /\b(I write|writes|writing|codes in|uses|using) Python\b/i,
      );
    }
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

test("contact uses only addresses already published on this site", async () => {
  const legal = await readFile(resolve(process.cwd(), "src", "config", "legal.ts"), "utf8");
  expect(legal).toContain(portfolioContact.email);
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
  await expect(page.locator('a[href="mailto:fawxzzy@gmail.com"]')).toHaveCount(1);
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
