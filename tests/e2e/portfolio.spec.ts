import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  portfolioBio,
  portfolioContact,
  portfolioDescription,
  portfolioEducation,
  portfolioExperience,
  portfolioPerson,
  portfolioResume,
  portfolioSkills,
} from "../../src/data/portfolio";

// Every string the home page (`/`, the Bio home) and the About page (`/about`, the resume) render
// from src/data/portfolio.ts, flattened, for the copy-truth checks.
function allPortfolioCopy() {
  return [
    ...Object.values(portfolioPerson),
    portfolioBio.headline,
    portfolioBio.byline,
    ...portfolioBio.lines,
    portfolioDescription,
    portfolioResume.label,
    portfolioContact.github.label,
    portfolioContact.linkedin.label,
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

// Owner decision 2026-12-29: no email address is published on the home or About page.
const emailAddress = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;

// MASTER_RECORD.md: no "led", "owned" or "sole" for a teammate's work. Each allowed use is pinned
// by its exact full text, so any new use anywhere fails until it is reviewed and listed here.
const ownershipWords = /\b(led|lead|leads|leading|owned|owns|sole|solely|single-handedly)\b/i;
const allowedOwnershipLines: readonly string[] = [
  // AmeriCorps FEMA Corps, the member's own working groups (verbatim from the bullet bank).
  "Presented 44 data-metric graphs to stakeholders, drafted 2 leadership reports on a field-office to recovery-office transition and led working groups.",
];

test("portfolio copy avoids every do-not-use claim", () => {
  const copy = allPortfolioCopy();
  // Guard against a vacuous pass: the bio and the resume together carry 80+ strings.
  expect(copy.length).toBeGreaterThan(60);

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

test("the home and About copy carries no account, player or usage figure", () => {
  // The two approved account phrasings lived on the projects list, which left the site on
  // 2026-12-29; nothing replaces them, so no counted-people figure may appear at all.
  const countedPeople =
    /\d[\d,]*\+?\s+(?:registered\s+|active\s+|monthly\s+)?(?:accounts?|players?|members?|customers?|users?|sign-?ups?|downloads?|installs?)\b/gi;
  expect(allPortfolioCopy().flatMap((text) => text.match(countedPeople) ?? [])).toEqual([]);
  for (const bad of ["20+ players with saved progression", "(80+ registered accounts)", "1,200 monthly users"]) {
    expect(bad.match(countedPeople), `"${bad}" must fail the figure check`).not.toBeNull();
  }
});

test("no email address or personal location line is published", async () => {
  // Owner decision 2026-12-29: the only contact routes are the two declared profile links.
  expect(Object.keys(portfolioContact).sort()).toEqual(["github", "linkedin"]);
  expect(portfolioContact.linkedin.href).toBe("https://www.linkedin.com/in/zachariahredfield/");
  expect(portfolioContact.github.href).toBe("https://github.com/fawxzzy");
  // The person record has no location field: no "Michigan" or "Open to remote" line anywhere.
  expect(Object.keys(portfolioPerson).sort()).toEqual(["name", "summary", "title"]);
  // No resume file ships until the owner publishes one.
  expect(portfolioResume.href).toBeNull();

  for (const text of allPortfolioCopy()) {
    expect(emailAddress.test(text), `"${text}" carries an email address`).toBe(false);
  }
  for (const file of [
    "src/app/page.tsx",
    "src/app/about/page.tsx",
    "src/components/portfolio/bio-home.tsx",
    "src/components/portfolio/about-experience.tsx",
    "src/components/site/site-footer.tsx",
    "src/data/portfolio.ts",
    "src/lib/seo.ts",
  ]) {
    const source = await readFile(resolve(process.cwd(), file), "utf8");
    expect(source.includes("mailto:"), `${file} links an email address`).toBe(false);
    expect(source.match(emailAddress), `${file} carries an email address`).toBeNull();
  }
});

test("the resume dates carry the owner's corrections and run newest first", () => {
  // Owner corrections 2026-12-29: Vertafore started June 2025; the Full Sail contract ran April
  // to May 2024.
  expect(Object.fromEntries(portfolioExperience.map((role) => [role.id, role.dates]))).toEqual({
    vertafore: "Jun 2025-Present",
    "full-sail-contract": "Apr 2024-May 2024",
    "fema-corps": "Feb 2024-Nov 2024",
  });

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const start = (dates: string) => {
    const [month, year] = dates.split("-")[0].trim().split(" ");
    return months.includes(month) ? Number(year) * 12 + months.indexOf(month) : Number.NaN;
  };
  const starts = portfolioExperience.map((role) => start(role.dates));
  expect(starts.every((value) => Number.isFinite(value) && value > 0)).toBe(true);
  expect([...starts].sort((a, b) => b - a)).toEqual(starts);
});

// External destinations a public page may link: the two profiles and the account portal (nav).
const declaredExternalLinks = [
  portfolioContact.github.href,
  portfolioContact.linkedin.href,
  "https://account.fawxzzy.com/account",
];

async function undeclaredExternalLinks(page: Page) {
  const external = await page
    .locator('main a[href^="http"]')
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href") ?? ""))]);
  return external.filter((href) => !declaredExternalLinks.includes(href));
}

test("the home page is the bio: wolf, hello, name line, two-line bio, apps button and profiles", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(`${portfolioPerson.name} | ${portfolioPerson.title}`);

  const bio = page.locator(".bio-home");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(portfolioBio.headline);
  await expect(bio.locator(".bio-home__byline")).toHaveText(portfolioBio.byline);
  await expect(bio.locator(".bio-home__text")).toHaveText([...portfolioBio.lines]);

  // The wolf is decorative (the heading and the name line carry the meaning) and it loads.
  const wolf = bio.locator(".bio-home__wolf img");
  await expect(wolf).toHaveAttribute("src", /\/brand\/fawxzzy-wolf\.png$/);
  await expect(wolf).toHaveAttribute("alt", "");
  await expect
    .poll(() => wolf.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0))
    .toBe(true);

  await expect(bio.getByRole("link", { name: "See my apps" })).toHaveAttribute("href", "/apps");
  const profiles = bio.getByRole("list", { name: "Profiles" });
  await expect(profiles.getByRole("link")).toHaveCount(2);
  await expect(profiles.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    portfolioContact.linkedin.href,
  );
  await expect(profiles.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    portfolioContact.github.href,
  );

  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  await expect(primaryNav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // The old dossier left the home page (owner pick 2026-12-29); the resume lives on /about.
  await expect(page.locator(".portfolio-dossier")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: /^(Projects|Games|Experience|Education|Skills|Contact)$/ }),
  ).toHaveCount(0);
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/newest first/i);
  expect(text).not.toMatch(/michigan|\bremote\b/i);
  expect(text).not.toMatch(/\b\d[\d,]*\+?\s+(?:merged\s+)?(?:PRs?|pull requests?|tests?|checks?|commits?)\b/i);
  expect(text).not.toMatch(emailAddress);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  expect(await undeclaredExternalLinks(page)).toEqual([]);

  const graph = JSON.parse(
    (await page.locator("#fawxzzy-person-structured-data").textContent()) ?? "{}",
  );
  const person = graph["@graph"].find((entry: { "@type": string }) => entry["@type"] === "Person");
  expect(person.name).toBe(portfolioPerson.name);
  expect(person.jobTitle).toBe(portfolioPerson.title);
  expect(person.sameAs).toEqual([portfolioContact.linkedin.href, portfolioContact.github.href]);
  expect(person).not.toHaveProperty("email");
  expect(JSON.stringify(graph)).not.toMatch(emailAddress);
});

async function bioGeometry(page: Page) {
  return page.evaluate(() => {
    const box = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`missing ${selector}`);
      const { bottom, left, right, top, width } = element.getBoundingClientRect();
      return { bottom, left, right, top, width };
    };
    const wolf = document.querySelector(".bio-home__wolf");
    const ring = wolf ? Number.parseFloat(getComputedStyle(wolf).getPropertyValue("--bio-wolf-ring")) : Number.NaN;
    return {
      heading: box(".bio-home h1"),
      ring,
      viewport: document.documentElement.clientWidth,
      wolf: box(".bio-home__wolf"),
    };
  });
}

test("the home wolf sits above the text on phones and beside it on wide screens", async ({ page }) => {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const phone = await bioGeometry(page);
    expect(phone.ring, "the wolf glow ring width is declared on the tile").toBeGreaterThan(0);
    expect(phone.wolf.bottom, `wolf above the heading at ${width}px`).toBeLessThanOrEqual(phone.heading.top);
    // The glow ring is part of the tile: its outer edge lines up with the text and stays on screen
    // (it ran 2px past the 8px phone gutter before 2026-12-29).
    expect(Math.abs(phone.wolf.left - phone.ring - phone.heading.left), `wolf ring aligned with the text at ${width}px`)
      .toBeLessThanOrEqual(1);
    expect(phone.wolf.left - phone.ring, `wolf ring on screen at ${width}px`).toBeGreaterThanOrEqual(0);
    expect(phone.wolf.right + phone.ring, `wolf ring on screen at ${width}px`).toBeLessThanOrEqual(phone.viewport);
    if (width === 390) {
      expect(phone.wolf.width, "phone wolf size").toBeGreaterThanOrEqual(200);
      expect(phone.wolf.width, "phone wolf size").toBeLessThanOrEqual(240);
    }
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect
    .poll(async () => {
      const wide = await bioGeometry(page);
      return wide.wolf.right <= wide.heading.left;
    }, { message: "wolf beside the heading on a wide screen" })
    .toBe(true);
});

test("the About page carries the resume with the corrected dates and no email or location line", async ({
  page,
}) => {
  await page.goto("/about");
  await expect(page).toHaveTitle(`About ${portfolioPerson.name} | Fawxzzy`);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(portfolioPerson.name);
  await expect(page.locator(".portfolio-hero__title")).toHaveText(portfolioPerson.title);
  await expect(page.locator(".portfolio-hero__summary")).toHaveText(portfolioPerson.summary);
  await expect(page.locator(".portfolio-hero")).not.toContainText(/michigan|remote/i);

  const actions = page.locator(".portfolio-hero__actions");
  await expect(actions.getByRole("link")).toHaveText([/^LinkedIn/, /^GitHub/, "See my apps"]);
  await expect(actions.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    portfolioContact.linkedin.href,
  );
  await expect(actions.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    portfolioContact.github.href,
  );
  await expect(actions.getByRole("link", { name: "See my apps" })).toHaveAttribute("href", "/apps");
  await expect(page.locator("[data-portfolio-resume]")).toHaveCount(0);

  const sectionIds = await page
    .locator(".portfolio-dossier > section")
    .evaluateAll((sections) => sections.map((section) => section.id));
  expect(sectionIds).toEqual(["experience", "education", "skills"]);
  const toc = page.getByRole("navigation", { name: "About sections" });
  await expect(toc.getByRole("link")).toHaveText(["Experience", "Education", "Skills"]);
  const tocTargets = await toc
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(tocTargets).toEqual(sectionIds.map((id) => `#${id}`));

  // Every role, newest first, with its corrected dates; role location lines stay with the job.
  await expect(page.locator("#experience .portfolio-timeline > li h3")).toHaveText(
    portfolioExperience.map((role) => role.organization),
  );
  for (const role of portfolioExperience) {
    const entry = page.locator(`[aria-labelledby="portfolio-role-${role.id}"]`);
    await expect(entry.locator(".portfolio-entry__meta")).toContainText(role.title);
    await expect(entry.locator(".portfolio-entry__meta")).toContainText(role.dates);
    await expect(entry.locator(".portfolio-entry__stack")).toHaveCount(role.location ? 1 : 0);
  }
  await expect(page.locator("#experience")).toContainText("Jun 2025-Present");
  await expect(page.locator("#experience")).toContainText("Apr 2024-May 2024");
  await expect(page.locator("#education")).toContainText(portfolioEducation.school);
  await expect(page.locator("#skills dt")).toHaveText(portfolioSkills.map(([label]) => label));

  // No primary-nav item is the About page; the footer "About me" link leads here.
  const primaryNav = page.getByRole("navigation", { name: "Primary" });
  await expect(primaryNav.locator('[aria-current="page"]')).toHaveCount(0);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  expect(await page.locator("main").innerText()).not.toMatch(emailAddress);
  expect(await undeclaredExternalLinks(page)).toEqual([]);
});

test("the footer About me link is the accent link on every page", async ({ page }) => {
  for (const path of ["/", "/apps", "/about"]) {
    await page.goto(path);
    const footer = page.getByRole("navigation", { name: "Footer" });
    await expect(footer.getByRole("link")).toHaveText(["Apps", "About me", "Account"]);
    const aboutLink = footer.getByRole("link", { name: "About me" });
    await expect(aboutLink).toHaveAttribute("href", "/about");

    const colors = await aboutLink.evaluate((link) => {
      // Resolve the accent token in the link's own context with a throwaway probe.
      const probe = document.createElement("span");
      probe.style.color = "rgb(var(--accent))";
      link.after(probe);
      const accent = getComputedStyle(probe).color;
      probe.remove();
      const apps = link.parentElement?.querySelector("a");
      return {
        accent,
        apps: apps ? getComputedStyle(apps).color : "",
        link: getComputedStyle(link).color,
      };
    });
    expect(colors.link, `About me colour on ${path}`).toBe(colors.accent);
    expect(colors.apps, `Apps colour on ${path}`).not.toBe(colors.accent);
  }
});

for (const [name, path] of [
  ["home", "/"],
  ["About", "/about"],
] as const) {
  test(`the ${name} page fits small phones with full-size touch targets`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);

      const geometry = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        smallTargets: [...document.querySelectorAll<HTMLElement>(".bio-home a, .portfolio-dossier a")]
          .map((link) => ({ text: link.textContent?.trim(), rect: link.getBoundingClientRect() }))
          .filter(({ rect }) => rect.width > 0 && rect.height < 44)
          .map(({ text, rect }) => `${text} ${Math.round(rect.width)}x${Math.round(rect.height)}`),
      }));

      expect(geometry.scrollWidth, `overflow on ${path} at ${width}px`).toBeLessThanOrEqual(geometry.clientWidth);
      expect(geometry.smallTargets, `touch targets on ${path} at ${width}px`).toEqual([]);
    }

    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
}
