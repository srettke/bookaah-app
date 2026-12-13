import { Link } from "@tanstack/react-router";

import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { Watch } from "./Watch";

/** The page a video link in a text opens: the video first, then a way to sign up or see more. */
export function WatchPage() {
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
      <SiteHeader />
      <Watch videoFirst />
      <div style={{ padding: "8px 24px 48px", textAlign: "center", background: "var(--bk-tint)" }}>
        <Link to="/" style={{ color: "var(--bk-plum)", fontSize: "17px", fontWeight: "800" }}>
          See everything Bookaah does →
        </Link>
      </div>
      <SiteFooter />
    </div>
  );
}
