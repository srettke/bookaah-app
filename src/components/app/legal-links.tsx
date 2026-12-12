import { LEGAL_DOCS, LEGAL_EMAIL } from "@/lib/legal";

const linkCls = "font-bold text-(--bk-plum) underline underline-offset-2";

/**
 * Links to the policies from inside the app. They open in the browser rather than inside the
 * Home Screen app, which has no back button to return from a website page.
 */
export function LegalLinks() {
  return (
    <nav
      aria-label="Legal"
      className="flex flex-wrap justify-center gap-x-5 gap-y-1 pt-1 text-[15px]"
    >
      {LEGAL_DOCS.map((doc) => (
        <a
          key={doc.path}
          href={doc.path}
          target="_blank"
          rel="noopener"
          className={`py-2 ${linkCls}`}
        >
          {doc.linkLabel}
        </a>
      ))}
      <a href={`mailto:${LEGAL_EMAIL}`} className={`py-2 ${linkCls}`}>
        Contact
      </a>
    </nav>
  );
}

/** The line under the sign-up button. */
export function SignUpAgreement() {
  return (
    <p className="text-center text-[14px] leading-snug text-(--bk-muted)">
      By continuing, you agree to our{" "}
      <a href="/terms" target="_blank" rel="noopener" className={linkCls}>
        Terms and Conditions
      </a>{" "}
      and{" "}
      <a href="/privacy" target="_blank" rel="noopener" className={linkCls}>
        Privacy Policy
      </a>
      .
    </p>
  );
}
