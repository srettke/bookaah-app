import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import bookaahLogo from "@/assets/bookaah-logo.png";

function SessionLink() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(data.session !== null));
  }, []);
  return (
    <Link
      to={signedIn ? "/app" : "/auth"}
      style={{ color: "var(--bk-plum)", padding: "10px 0", fontSize: "16px", fontWeight: "800" }}
    >
      {signedIn ? "Open app" : "Sign in"}
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header style={{ borderBottom: "1px solid var(--bk-hairline)", background: "var(--bk-white)" }}>
      <div
        style={{
          maxWidth: "1160px",
          margin: "0 auto",
          padding: "14px 24px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px 24px",
        }}
      >
        <a href="#top" aria-label="Bookaah home" style={{ display: "flex" }}>
          <img
            src={bookaahLogo}
            alt="Bookaah"
            style={{ height: "40px", width: "176px", objectFit: "contain" }}
          />
        </a>
        <nav
          aria-label="Main"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "4px 26px",
            fontSize: "16px",
            fontWeight: "700",
          }}
        >
          <a href="#how" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            How it works
          </a>
          <a href="#features" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            Features
          </a>
          <a href="#safety" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            Safety
          </a>
          <a href="#pricing" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            Pricing
          </a>
          <a href="#faq" style={{ color: "var(--bk-plum)", padding: "10px 0" }}>
            FAQ
          </a>
        </nav>
        <SessionLink />
        <Link
          to="/auth"
          search={{ mode: "signup" }}
          style={{
            height: "46px",
            padding: "0 22px",
            borderRadius: "999px",
            background: "var(--bk-pink)",
            color: "var(--bk-white)",
            display: "flex",
            alignItems: "center",
            fontSize: "16px",
            fontWeight: "800",
          }}
        >
          Get your number
        </Link>
      </div>
    </header>
  );
}
