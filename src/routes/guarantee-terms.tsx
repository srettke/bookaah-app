import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/site/LegalPage";
import { legalDoc, legalHead } from "@/lib/legal";

export const Route = createFileRoute("/guarantee-terms")({
  head: () => legalHead("/guarantee-terms"),
  component: () => <LegalPage doc={legalDoc("/guarantee-terms")} />,
});
