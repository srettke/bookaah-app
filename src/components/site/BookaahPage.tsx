import { SiteHeader } from "./SiteHeader";
import { Hero } from "./Hero";
import { Watch } from "./Watch";
import { Guarantee } from "./Guarantee";
import { AlwaysOn } from "./AlwaysOn";
import { Value } from "./Value";
import { WorkNumber } from "./WorkNumber";
import { Features } from "./Features";
import { TrafficLights } from "./TrafficLights";
import { Safety } from "./Safety";
import { WithoutAi } from "./WithoutAi";
import { HowItWorks } from "./HowItWorks";
import { Pricing } from "./Pricing";
import { Faq } from "./Faq";
import { FinalCta } from "./FinalCta";
import { SiteFooter } from "./SiteFooter";

export function BookaahPage() {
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
      <Hero />
      <Watch />
      <Guarantee />
      <AlwaysOn />
      <Value />
      <WorkNumber />
      <Features />
      <TrafficLights />
      <Safety />
      <WithoutAi />
      <HowItWorks />
      <Pricing />
      <Faq />
      <FinalCta />
      <SiteFooter />
    </div>
  );
}
