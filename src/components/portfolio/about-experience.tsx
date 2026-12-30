import { AmbientBrandBackground } from "@/components/ambient/ambient-brand-background";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteNav } from "@/components/site/site-nav";
import { StaticLink } from "@/components/site/static-link";
import { productIdentity } from "@/config/product";
import {
  portfolioContact,
  portfolioEducation,
  portfolioExperience,
  portfolioPerson,
  portfolioResume,
  portfolioSkills,
} from "@/data/portfolio";

// The About page (`/about`): every resume claim, moved off the home page (owner pick 2026-12-29).
// No email address and no personal location line; the role location lines stay with each job.
const sections = [
  { id: "experience", label: "Experience" },
  { id: "education", label: "Education" },
  { id: "skills", label: "Skills" },
] as const;

export function AboutExperience() {
  const education = portfolioEducation;

  return (
    <main className="portfolio-page app-theme-fawxzzy" id="main-content">
      <AmbientBrandBackground
        intensity="soft"
        particleCount={8}
        palette={{
          base: "#070C0A",
          glow: "#7F977C",
          glowStrong: "#A4B5A3",
          wisp: "#5C725D",
          particle: "#CFD8D0",
          warm: "#1C2420",
        }}
      />

      <div className="shell-container">
        <SiteNav current="about" />

        <div className="portfolio-dossier">
          <header className="portfolio-hero surface-panel" aria-labelledby="portfolio-name">
            <h1 id="portfolio-name">{portfolioPerson.name}</h1>
            <p className="portfolio-hero__title">{portfolioPerson.title}</p>
            <p className="portfolio-hero__summary">{portfolioPerson.summary}</p>
            <div className="portfolio-hero__actions">
              <StaticLink
                className="catalog-button catalog-button--primary"
                href={portfolioContact.linkedin.href}
              >
                {portfolioContact.linkedin.label}
                <span aria-hidden="true"> ↗</span>
              </StaticLink>
              <StaticLink
                className="catalog-button catalog-button--secondary"
                href={portfolioContact.github.href}
              >
                {portfolioContact.github.label}
                <span aria-hidden="true"> ↗</span>
              </StaticLink>
              <StaticLink
                className="catalog-button catalog-button--secondary"
                href={productIdentity.appsPath}
              >
                See my apps
              </StaticLink>
              {portfolioResume.href ? (
                <StaticLink
                  className="catalog-button catalog-button--secondary"
                  data-portfolio-resume="true"
                  href={portfolioResume.href}
                >
                  {portfolioResume.label}
                </StaticLink>
              ) : null}
            </div>
          </header>

          <nav aria-label="About sections" className="portfolio-toc">
            {sections.map((section) => (
              <StaticLink href={`#${section.id}`} key={section.id}>
                {section.label}
              </StaticLink>
            ))}
          </nav>

          <section
            aria-labelledby="experience-heading"
            className="portfolio-section"
            id="experience"
          >
            <div className="portfolio-section__head">
              <h2 id="experience-heading">Experience</h2>
            </div>
            <ol className="portfolio-timeline">
              {portfolioExperience.map((role) => (
                <li
                  aria-labelledby={`portfolio-role-${role.id}`}
                  className="portfolio-entry surface-panel"
                  key={role.id}
                >
                  <div className="portfolio-entry__head">
                    <h3 id={`portfolio-role-${role.id}`}>{role.organization}</h3>
                    <p className="portfolio-entry__meta">
                      <span>{role.title}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{role.dates}</span>
                    </p>
                  </div>
                  {role.location ? (
                    <p className="portfolio-entry__stack">{role.location}</p>
                  ) : null}
                  <ul className="portfolio-entry__bullets">
                    {role.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>

          <section
            aria-labelledby="education-heading"
            className="portfolio-section"
            id="education"
          >
            <div className="portfolio-section__head">
              <h2 id="education-heading">Education</h2>
            </div>
            <div className="portfolio-entry surface-panel">
              <div className="portfolio-entry__head">
                <h3>{education.school}</h3>
                <p className="portfolio-entry__meta">
                  <span>{education.degree}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{education.dates}</span>
                </p>
              </div>
              <p className="portfolio-entry__text">{education.coursework}</p>
            </div>
            <div className="portfolio-entry surface-panel">
              <div className="portfolio-entry__head">
                <h3>{education.training.name}</h3>
                <p className="portfolio-entry__meta">
                  <span>{education.training.note}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{education.training.dates}</span>
                </p>
              </div>
              <p className="portfolio-entry__text">{education.training.summary}</p>
            </div>
            <div className="portfolio-entry surface-panel">
              <h3>Certifications</h3>
              <ul className="portfolio-entry__bullets portfolio-entry__bullets--compact">
                {education.certifications.map((certification) => (
                  <li key={certification}>{certification}</li>
                ))}
              </ul>
              <h3 className="portfolio-entry__subhead">Honors</h3>
              <ul className="portfolio-entry__bullets portfolio-entry__bullets--compact">
                {education.honors.map((honor) => (
                  <li key={honor}>{honor}</li>
                ))}
              </ul>
            </div>
          </section>

          <section aria-labelledby="skills-heading" className="portfolio-section" id="skills">
            <div className="portfolio-section__head">
              <h2 id="skills-heading">Skills</h2>
            </div>
            <dl className="portfolio-skills surface-panel">
              {portfolioSkills.map(([label, list]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{list}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <SiteFooter />
      </div>
    </main>
  );
}
