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
import { cbFontClass, CbFooter, CbFox, CbNav } from "./chrome";

// "carbon" About: the same resume content as AboutExperience, laid out as machined slabs with
// laser-etched rules. Every decoration here (the fox badge, reticle, etched rules, chamfers, the
// role index marks) is CSS backgrounds, masks or pseudo-elements, so the page adds no text nodes.
const sections = [
  { id: "experience", label: "Experience" },
  { id: "education", label: "Education" },
  { id: "skills", label: "Skills" },
] as const;

export function About() {
  const education = portfolioEducation;

  return (
    <main className={`cb-page cb-page--about ${cbFontClass}`} id="main-content">
      <CbNav current="about" />

      <header aria-labelledby="portfolio-name" className="cb-wrap cb-head cb-head--about">
        <div className="cb-slab cb-slab--head">
          <div className="cb-slab__body cb-head__body">
            <CbFox className="cb-head__fox" />
            <div className="cb-head__text">
              <h1 className="cb-head__title cb-head__title--name" id="portfolio-name">
                {portfolioPerson.name}
              </h1>
              <p className="cb-head__eyebrow">{portfolioPerson.title}</p>
              <p className="cb-head__lede cb-head__lede--summary">{portfolioPerson.summary}</p>
              <div className="cb-head__actions">
                <StaticLink className="cb-bar" href={portfolioContact.linkedin.href}>
                  <span className="cb-bar__label">{portfolioContact.linkedin.label}</span>
                  <span aria-hidden="true" className="cb-arrow">
                    {" "}↗
                  </span>
                </StaticLink>
                <StaticLink className="cb-key" href={portfolioContact.github.href}>
                  {portfolioContact.github.label}
                  <span aria-hidden="true" className="cb-arrow">
                    {" "}↗
                  </span>
                </StaticLink>
                <StaticLink className="cb-key" href={productIdentity.appsPath}>
                  See my apps
                </StaticLink>
                {portfolioResume.href ? (
                  <StaticLink
                    className="cb-key"
                    data-portfolio-resume="true"
                    href={portfolioResume.href}
                  >
                    {portfolioResume.label}
                  </StaticLink>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="cb-wrap">
        <nav aria-label="About sections" className="cb-toc">
          {sections.map((section) => (
            <StaticLink className="cb-toc__link" href={`#${section.id}`} key={section.id}>
              <span>{section.label}</span>
            </StaticLink>
          ))}
        </nav>
      </div>

      <div className="cb-wrap cb-dossier">
        <section aria-labelledby="experience-heading" className="cb-section" id="experience">
          <h2 className="cb-section__title" id="experience-heading">
            Experience
          </h2>
          <ol className="cb-roles">
            {portfolioExperience.map((role) => (
              <li
                aria-labelledby={`portfolio-role-${role.id}`}
                className="cb-panel cb-role"
                key={role.id}
              >
                <div className="cb-panel__head">
                  <h3 className="cb-panel__title" id={`portfolio-role-${role.id}`}>
                    {role.organization}
                  </h3>
                  <p className="cb-panel__meta">
                    <span className="cb-panel__role">{role.title}</span>
                    <span className="cb-panel__dates">{role.dates}</span>
                  </p>
                  {role.location ? <p className="cb-panel__place">{role.location}</p> : null}
                </div>
                <ul className="cb-ticks">
                  {role.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="education-heading" className="cb-section" id="education">
          <h2 className="cb-section__title" id="education-heading">
            Education
          </h2>
          <div className="cb-edu">
            <div className="cb-panel">
              <div className="cb-panel__head">
                <h3 className="cb-panel__title">{education.school}</h3>
                <p className="cb-panel__meta">
                  <span className="cb-panel__role">{education.degree}</span>
                  <span className="cb-panel__dates">{education.dates}</span>
                </p>
              </div>
              <p className="cb-panel__text">{education.coursework}</p>
            </div>
            <div className="cb-panel">
              <div className="cb-panel__head">
                <h3 className="cb-panel__title">{education.training.name}</h3>
                <p className="cb-panel__meta">
                  <span className="cb-panel__role">{education.training.note}</span>
                  <span className="cb-panel__dates">{education.training.dates}</span>
                </p>
              </div>
              <p className="cb-panel__text">{education.training.summary}</p>
            </div>
            <div className="cb-panel cb-panel--wide">
              <h3 className="cb-panel__sub">Certifications</h3>
              <ul className="cb-ticks cb-ticks--compact">
                {education.certifications.map((certification) => (
                  <li key={certification}>{certification}</li>
                ))}
              </ul>
              <h3 className="cb-panel__sub">Honors</h3>
              <ul className="cb-ticks cb-ticks--compact">
                {education.honors.map((honor) => (
                  <li key={honor}>{honor}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="skills-heading" className="cb-section" id="skills">
          <h2 className="cb-section__title" id="skills-heading">
            Skills
          </h2>
          <dl className="cb-skills">
            {portfolioSkills.map(([label, list]) => (
              <div className="cb-skill" key={label}>
                <dt>{label}</dt>
                <dd>{list}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <CbFooter />
    </main>
  );
}
