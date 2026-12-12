import { Fragment } from "react";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { inlineParts, LEGAL_DOCS, legalIntro, numberedClauses, type LegalDoc } from "@/lib/legal";

const linkStyle = {
  color: "var(--bk-pink-deep)",
  fontWeight: "700",
  textDecoration: "underline",
  textUnderlineOffset: "3px",
} as const;

/** One clause's text with its bold words and links in place. */
export function LegalText({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((part, i) => {
        if (part.href) {
          return (
            <a key={i} href={part.href} style={linkStyle}>
              {part.text}
            </a>
          );
        }
        if (part.bold) {
          return (
            <strong key={i} style={{ color: "var(--bk-plum)", fontWeight: "900" }}>
              {part.text}
            </strong>
          );
        }
        return <Fragment key={i}>{part.text}</Fragment>;
      })}
    </>
  );
}

/** The document itself: title, who we are, links to the other policies, then each section. */
export function LegalArticle({ doc }: { doc: LegalDoc }) {
  const [entity = "", contact = "", updated = ""] = legalIntro();
  return (
    <article
      style={{
        maxWidth: "820px",
        margin: "0 auto",
        padding: "clamp(24px, 5vw, 48px)",
        background: "var(--bk-white)",
        border: "1px solid var(--bk-border)",
        borderRadius: "28px",
      }}
    >
      <h1
        style={{
          margin: "0 0 14px",
          fontSize: "clamp(30px, 7vw, 42px)",
          lineHeight: "1.1",
          fontWeight: "900",
          color: "var(--bk-plum)",
        }}
      >
        {doc.title}
      </h1>
      <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "15px" }}>
        <p style={{ margin: "0", color: "var(--bk-text)", fontWeight: "700" }}>
          <LegalText text={entity} />
        </p>
        <p style={{ margin: "0", color: "var(--bk-muted)" }}>
          <LegalText text={contact} />
        </p>
        <p style={{ margin: "0", color: "var(--bk-muted)" }}>
          <LegalText text={updated} />
        </p>
      </div>
      <nav
        aria-label="Policies"
        style={{ display: "flex", flexWrap: "wrap", gap: "8px", margin: "22px 0 8px" }}
      >
        {LEGAL_DOCS.map((d) => {
          const current = d.path === doc.path;
          return (
            <a
              key={d.path}
              href={d.path}
              aria-current={current ? "page" : undefined}
              style={{
                padding: "8px 14px",
                borderRadius: "999px",
                fontSize: "15px",
                fontWeight: "800",
                border: `1px solid ${current ? "var(--bk-plum)" : "var(--bk-border-strong)"}`,
                background: current ? "var(--bk-plum)" : "var(--bk-white)",
                color: current ? "var(--bk-white)" : "var(--bk-plum)",
              }}
            >
              {d.linkLabel}
            </a>
          );
        })}
      </nav>
      <hr
        style={{
          border: "0",
          borderTop: "2px solid var(--bk-pink)",
          margin: "18px 0 6px",
        }}
      />
      {doc.sections.map((section, s) => {
        const n = s + 1;
        return (
          <section
            key={section.heading}
            id={`section-${n}`}
            aria-labelledby={`section-${n}-title`}
            style={{ scrollMarginTop: "16px" }}
          >
            <h2
              id={`section-${n}-title`}
              style={{
                margin: "30px 0 12px",
                fontSize: "21px",
                lineHeight: "1.25",
                fontWeight: "900",
                color: "var(--bk-plum)",
              }}
            >
              {n}. {section.heading}
            </h2>
            {numberedClauses(section, n).map((clause, i) =>
              clause.kind === "clause" ? (
                <div
                  key={i}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "44px minmax(0, 1fr)",
                    gap: "6px",
                    margin: "0 0 12px",
                  }}
                >
                  <span
                    style={{
                      paddingTop: "3px",
                      fontSize: "15px",
                      fontWeight: "800",
                      color: "var(--bk-muted)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {clause.number}
                  </span>
                  <p
                    style={{
                      margin: "0",
                      fontSize: "17px",
                      lineHeight: "1.6",
                      color: "var(--bk-text)",
                    }}
                  >
                    <LegalText text={clause.text} />
                  </p>
                </div>
              ) : (
                <ul
                  key={i}
                  style={{
                    margin: "-4px 0 14px",
                    paddingLeft: "70px",
                    listStyle: "disc",
                    color: "var(--bk-text)",
                  }}
                >
                  {clause.items.map((item) => (
                    <li
                      key={item}
                      style={{ margin: "0 0 6px", fontSize: "17px", lineHeight: "1.55" }}
                    >
                      <LegalText text={item} />
                    </li>
                  ))}
                </ul>
              ),
            )}
          </section>
        );
      })}
    </article>
  );
}

/** A policy page on the website: the site's header and footer around the document. */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <div
      className="bookaah"
      style={{
        minWidth: "0",
        background: "var(--bk-white)",
        color: "var(--bk-ink)",
        fontFamily: "var(--font-nunito)",
      }}
    >
      <SiteHeader linkBase="/" />
      <main style={{ background: "var(--bk-tint)", padding: "clamp(16px, 4vw, 40px) 12px" }}>
        <LegalArticle doc={doc} />
      </main>
      <SiteFooter linkBase="/" />
    </div>
  );
}
