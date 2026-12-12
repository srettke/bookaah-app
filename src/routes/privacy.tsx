import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/site/LegalPage";
import { legalDoc, legalHead } from "@/lib/legal";

export const Route = createFileRoute("/privacy")({
  head: () => legalHead("/privacy"),
  component: () => <LegalPage doc={legalDoc("/privacy")} />,
});
